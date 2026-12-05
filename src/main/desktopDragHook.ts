import { app } from 'electron';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as readline from 'node:readline';

/**
 * Desktop mouse-drag bridge for the live wallpaper.
 *
 * The wallpaper host window sits BELOW the desktop icons, so it can never
 * receive mouse events directly. This helper installs a low-level mouse hook
 * (WH_MOUSE_LL) that only takes over left-button drags starting on an EMPTY
 * part of the desktop (icon hit-testing via LVM_HITTEST). Drag deltas are
 * streamed to the Electron main process, which forwards them to the hosted
 * player, where they orbit the camera.
 *
 * Plain clicks are replayed so click-to-deselect-icons still works, and all
 * other desktop interactions (icons, taskbar, right-click menu, apps) are
 * left untouched.
 */

export interface DesktopDragCallbacks {
  onDrag: (dx: number, dy: number) => void;
  onDragEnd: () => void;
  onLog?: (message: string) => void;
  onError?: (message: string) => void;
}

let child: ChildProcessWithoutNullStreams | null = null;
let startPromise: Promise<boolean> | null = null;
let resolveStart: ((ok: boolean) => void) | null = null;
let readyTimer: ReturnType<typeof setTimeout> | null = null;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let pendingDx = 0;
let pendingDy = 0;
let stopping = false;
let generation = 0;

export function startDesktopDragHook(cb: DesktopDragCallbacks): Promise<boolean> {
  if (process.platform !== 'win32') return Promise.resolve(false);
  if (child) return Promise.resolve(true);
  if (startPromise) return startPromise;

  const gen = ++generation;
  startPromise = new Promise<boolean>((resolve) => {
    resolveStart = resolve;
    void spawnHook(cb, gen);
  });
  return startPromise;
}

export function stopDesktopDragHook(): void {
  // Invalidate any in-flight spawn so a rapid off/on cannot leave two hooks.
  generation++;
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (readyTimer) {
    clearTimeout(readyTimer);
    readyTimer = null;
  }
  pendingDx = 0;
  pendingDy = 0;

  const proc = child;
  child = null;
  startPromise = null;
  settle(false);
  stopping = true;
  if (!proc) return;
  try {
    proc.stdin.end();
  } catch {
    /* already closed */
  }
  try {
    proc.kill();
  } catch {
    /* already gone */
  }
}

async function spawnHook(cb: DesktopDragCallbacks, gen: number): Promise<void> {
  stopping = false;
  try {
    const scriptPath = path.join(app.getPath('temp'), 'ascii-gen-desktop-drag.ps1');
    await fs.writeFile(scriptPath, DESKTOP_DRAG_PS1, 'utf8');
    if (gen !== generation || stopping) return;

    const powershell = path.join(
      process.env.SystemRoot || 'C:\\Windows',
      'System32',
      'WindowsPowerShell',
      'v1.0',
      'powershell.exe',
    );
    const proc = spawn(
      powershell,
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
      {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env, ASCII_GEN_PARENT_PID: String(process.pid) },
      },
    );
    child = proc;
    if (gen !== generation || stopping) {
      child = null;
      try {
        proc.kill();
      } catch {
        /* already gone */
      }
      return;
    }

    const flush = (): void => {
      flushTimer = null;
      if (!pendingDx && !pendingDy) return;
      const dx = pendingDx;
      const dy = pendingDy;
      pendingDx = 0;
      pendingDy = 0;
      cb.onDrag(dx, dy);
    };

    const rl = readline.createInterface({ input: proc.stdout, crlfDelay: Infinity });
    rl.on('line', (line) => {
      if (gen !== generation || child !== proc || stopping) return;
      if (line === 'ready') {
        if (readyTimer) {
          clearTimeout(readyTimer);
          readyTimer = null;
        }
        cb.onLog?.('desktop mouse hook ready');
        settle(true);
        return;
      }
      if (line === 'U') {
        if (flushTimer) {
          clearTimeout(flushTimer);
          flushTimer = null;
        }
        flush();
        cb.onDragEnd();
        return;
      }
      if (line.startsWith('D ')) {
        const parts = line.split(' ');
        const dx = Number(parts[1]);
        const dy = Number(parts[2]);
        if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
        pendingDx += Math.round(dx);
        pendingDy += Math.round(dy);
        if (!flushTimer) flushTimer = setTimeout(flush, 16);
        return;
      }
      if (line.startsWith('error ')) {
        cb.onError?.(line.slice(6));
        settle(false);
        stopDesktopDragHook();
      }
    });

    proc.stderr.on('data', (buf: Buffer) => {
      if (gen !== generation || child !== proc) return;
      const text = String(buf).trim();
      if (text) cb.onError?.(text);
    });

    proc.on('exit', (code) => {
      if (gen !== generation || child !== proc) return;
      child = null;
      startPromise = null;
      if (readyTimer) {
        clearTimeout(readyTimer);
        readyTimer = null;
      }
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      if (!stopping) {
        cb.onError?.(`desktop mouse hook exited (${code ?? 'unknown'})`);
        settle(false);
      }
    });

    proc.on('error', (err) => {
      if (gen !== generation || child !== proc) return;
      child = null;
      startPromise = null;
      cb.onError?.(err.message);
      settle(false);
    });

    readyTimer = setTimeout(() => {
      readyTimer = null;
      if (gen !== generation || stopping) return;
      cb.onError?.('desktop mouse hook did not start in time');
      settle(false);
      stopDesktopDragHook();
    }, 10000);
  } catch (err) {
    if (gen !== generation) return;
    cb.onError?.(err instanceof Error ? err.message : String(err));
    settle(false);
    startPromise = null;
  }
}

function settle(ok: boolean): void {
  if (!resolveStart) return;
  const resolve = resolveStart;
  resolveStart = null;
  resolve(ok);
}

/**
 * PowerShell script embedding the C# hook. Kept in one file so Add-Type can
 * compile it on first use (roughly one second) without shipping a native
 * addon. The helper exits automatically when its stdin closes or when the
 * Electron parent process disappears.
 */
const DESKTOP_DRAG_PS1 = String.raw`$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class DesktopDragHook
{
    private const int WH_MOUSE_LL = 14;
    private const int WM_LBUTTONDOWN = 0x0201;
    private const int WM_LBUTTONUP = 0x0202;
    private const int WM_MOUSEMOVE = 0x0200;
    private const int WM_QUIT = 0x0012;
    private const uint LVM_HITTEST = 0x1012;
    private const uint PROCESS_VM_OPERATION = 0x0008;
    private const uint PROCESS_VM_READ = 0x0010;
    private const uint PROCESS_VM_WRITE = 0x0020;
    private const uint MEM_COMMIT = 0x1000;
    private const uint MEM_RESERVE = 0x2000;
    private const uint MEM_RELEASE = 0x8000;
    private const uint PAGE_READWRITE = 0x04;
    private const uint SMTO_BLOCK = 0x0001;
    private const uint SMTO_ABORTIFHUNG = 0x0002;
    private const uint REPLAY_SIGNATURE = 0x41534349;
    private const uint INPUT_MOUSE = 0;
    private const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
    private const uint MOUSEEVENTF_LEFTUP = 0x0004;
    private const int DRAG_THRESHOLD = 4;

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT
    {
        public int X;
        public int Y;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MSLLHOOKSTRUCT
    {
        public POINT pt;
        public uint mouseData;
        public uint flags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct LVHITTESTINFO
    {
        public POINT pt;
        public uint flags;
        public int iItem;
        public int iSubItem;
        public int iGroup;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MOUSEINPUT
    {
        public int dx;
        public int dy;
        public uint mouseData;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct INPUT
    {
        public uint type;
        public MOUSEINPUT mi;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MSG
    {
        public IntPtr hwnd;
        public uint message;
        public IntPtr wParam;
        public IntPtr lParam;
        public uint time;
        public POINT pt;
        public uint lPrivate;
    }

    private delegate IntPtr LowLevelMouseProc(int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern IntPtr SetWindowsHookEx(int idHook, LowLevelMouseProc lpfn, IntPtr hMod, uint dwThreadId);

    [DllImport("user32.dll")]
    private static extern bool UnhookWindowsHookEx(IntPtr hhk);

    [DllImport("user32.dll")]
    private static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);

    [DllImport("kernel32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr GetModuleHandle(string lpModuleName);

    [DllImport("kernel32.dll")]
    private static extern uint GetCurrentThreadId();

    [DllImport("user32.dll")]
    private static extern IntPtr WindowFromPoint(POINT p);

    [DllImport("user32.dll")]
    private static extern IntPtr GetParent(IntPtr hWnd);

    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    private static extern IntPtr FindWindowEx(IntPtr hwndParent, IntPtr hwndChildAfter, string lpszClass, string lpszWindow);

    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);

    [DllImport("user32.dll")]
    private static extern bool ScreenToClient(IntPtr hWnd, ref POINT lpPoint);

    [DllImport("user32.dll")]
    private static extern int GetWindowThreadProcessId(IntPtr hWnd, out int lpdwProcessId);

    [DllImport("user32.dll")]
    private static extern bool IsWindow(IntPtr hWnd);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam, uint fuFlags, uint uTimeout, out IntPtr lpdwResult);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, int dwProcessId);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr VirtualAllocEx(IntPtr hProcess, IntPtr lpAddress, UIntPtr dwSize, uint flAllocationType, uint flProtect);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool VirtualFreeEx(IntPtr hProcess, IntPtr lpAddress, UIntPtr dwSize, uint dwFreeType);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool WriteProcessMemory(IntPtr hProcess, IntPtr lpBaseAddress, IntPtr lpBuffer, UIntPtr nSize, out UIntPtr lpNumberOfBytesWritten);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool CloseHandle(IntPtr hObject);

    [DllImport("user32.dll")]
    private static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

    [DllImport("user32.dll")]
    private static extern bool PostThreadMessage(uint idThread, uint Msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern int GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);

    [DllImport("user32.dll")]
    private static extern bool TranslateMessage(ref MSG lpMsg);

    [DllImport("user32.dll")]
    private static extern IntPtr DispatchMessage(ref MSG lpMsg);

    private static LowLevelMouseProc proc;
    private static IntPtr hook = IntPtr.Zero;
    private static bool dragging = false;
    private static bool moved = false;
    private static POINT startPoint;
    private static POINT lastPoint;
    private static IntPtr cachedList = IntPtr.Zero;
    private static IntPtr cachedProcess = IntPtr.Zero;
    private static IntPtr cachedRemote = IntPtr.Zero;
    private static int cachedPid = 0;

    public static void Run()
    {
        uint threadId = GetCurrentThreadId();
        StartWatchers(threadId);

        proc = HookCallback;
        hook = SetWindowsHookEx(WH_MOUSE_LL, proc, GetModuleHandle(null), 0);
        if (hook == IntPtr.Zero)
        {
            Console.Error.WriteLine("hook-failed " + Marshal.GetLastWin32Error());
            return;
        }

        Console.WriteLine("ready");
        Console.Out.Flush();

        MSG msg;
        while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0)
        {
            TranslateMessage(ref msg);
            DispatchMessage(ref msg);
        }

        UnhookWindowsHookEx(hook);
        hook = IntPtr.Zero;
        ResetListBuffer();
    }

    private static void StartWatchers(uint threadId)
    {
        Thread stdinWatcher = new Thread(delegate()
        {
            try
            {
                while (Console.In.ReadLine() != null)
                {
                    // The parent only uses stdin as a lifetime signal.
                }
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine("watcher-error " + ex.ToString());
            }
            PostThreadMessage(threadId, WM_QUIT, IntPtr.Zero, IntPtr.Zero);
        });
        stdinWatcher.IsBackground = true;
        stdinWatcher.Start();

        int parentPid;
        string pidText = Environment.GetEnvironmentVariable("ASCII_GEN_PARENT_PID");
        if (pidText != null && int.TryParse(pidText, out parentPid) && parentPid > 0)
        {
            Thread parentWatcher = new Thread(delegate()
            {
                while (true)
                {
                    Thread.Sleep(2000);
                    try
                    {
                        Process.GetProcessById(parentPid);
                    }
                    catch
                    {
                        PostThreadMessage(threadId, WM_QUIT, IntPtr.Zero, IntPtr.Zero);
                        return;
                    }
                }
            });
            parentWatcher.IsBackground = true;
            parentWatcher.Start();
        }
    }

    private static IntPtr HookCallback(int nCode, IntPtr wParam, IntPtr lParam)
    {
        if (nCode >= 0)
        {
            MSLLHOOKSTRUCT data = (MSLLHOOKSTRUCT)Marshal.PtrToStructure(lParam, typeof(MSLLHOOKSTRUCT));
            if (data.dwExtraInfo != (IntPtr)REPLAY_SIGNATURE)
            {
                int msg = wParam.ToInt32();
                if (msg == WM_LBUTTONDOWN)
                {
                    if (IsEmptyDesktop(data.pt))
                    {
                        dragging = true;
                        moved = false;
                        startPoint = data.pt;
                        lastPoint = data.pt;
                        return (IntPtr)1;
                    }
                }
                else if (msg == WM_MOUSEMOVE)
                {
                    if (dragging)
                    {
                        int dx = data.pt.X - lastPoint.X;
                        int dy = data.pt.Y - lastPoint.Y;
                        if (!moved)
                        {
                            int ax = Math.Abs(data.pt.X - startPoint.X);
                            int ay = Math.Abs(data.pt.Y - startPoint.Y);
                            if (ax + ay >= DRAG_THRESHOLD) moved = true;
                        }
                        if (moved)
                        {
                            lastPoint = data.pt;
                            if (dx != 0 || dy != 0)
                            {
                                Console.WriteLine("D " + dx + " " + dy);
                                Console.Out.Flush();
                            }
                        }
                        // Let the cursor move normally. The initial button-down was
                        // swallowed, so Explorer never starts a rubber-band selection;
                        // passing moves only keeps the pointer in sync with the drag.
                        return CallNextHookEx(hook, nCode, wParam, lParam);
                    }
                }
                else if (msg == WM_LBUTTONUP)
                {
                    if (dragging)
                    {
                        bool wasMoved = moved;
                        dragging = false;
                        moved = false;
                        if (wasMoved)
                        {
                            Console.WriteLine("U");
                            Console.Out.Flush();
                        }
                        else
                        {
                            ReplayClick();
                        }
                        return (IntPtr)1;
                    }
                }
            }
        }
        return CallNextHookEx(hook, nCode, wParam, lParam);
    }

    private static string ClassName(IntPtr hWnd)
    {
        StringBuilder sb = new StringBuilder(256);
        GetClassName(hWnd, sb, sb.Capacity);
        return sb.ToString();
    }

    private static IntPtr FindListView(IntPtr parent, int depth)
    {
        if (depth > 5) return IntPtr.Zero;
        IntPtr child = IntPtr.Zero;
        while ((child = FindWindowEx(parent, child, null, null)) != IntPtr.Zero)
        {
            if (ClassName(child) == "SysListView32") return child;
            IntPtr found = FindListView(child, depth + 1);
            if (found != IntPtr.Zero) return found;
        }
        return IntPtr.Zero;
    }

    private static void ResetListBuffer()
    {
        if (cachedRemote != IntPtr.Zero && cachedProcess != IntPtr.Zero)
        {
            VirtualFreeEx(cachedProcess, cachedRemote, UIntPtr.Zero, MEM_RELEASE);
        }
        if (cachedProcess != IntPtr.Zero)
        {
            CloseHandle(cachedProcess);
        }
        cachedList = IntPtr.Zero;
        cachedProcess = IntPtr.Zero;
        cachedRemote = IntPtr.Zero;
        cachedPid = 0;
    }

    private static bool EnsureListBuffer(IntPtr list)
    {
        if (list == cachedList && cachedProcess != IntPtr.Zero && IsWindow(list))
        {
            int currentPid;
            GetWindowThreadProcessId(list, out currentPid);
            if (currentPid == cachedPid) return true;
        }
        ResetListBuffer();

        int processId;
        GetWindowThreadProcessId(list, out processId);
        if (processId == 0) return false;
        IntPtr process = OpenProcess(PROCESS_VM_OPERATION | PROCESS_VM_READ | PROCESS_VM_WRITE, false, processId);
        if (process == IntPtr.Zero) return false;
        int size = Math.Max(Marshal.SizeOf(typeof(LVHITTESTINFO)), 64);
        IntPtr remote = VirtualAllocEx(process, IntPtr.Zero, (UIntPtr)size, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
        if (remote == IntPtr.Zero)
        {
            CloseHandle(process);
            return false;
        }
        cachedList = list;
        cachedProcess = process;
        cachedRemote = remote;
        cachedPid = processId;
        return true;
    }

    private static int HitTestItem(IntPtr list, POINT clientPoint)
    {
        if (!EnsureListBuffer(list)) return -2;
        LVHITTESTINFO info = new LVHITTESTINFO();
        info.pt = clientPoint;
        int size = Marshal.SizeOf(typeof(LVHITTESTINFO));
        IntPtr local = Marshal.AllocHGlobal(size);
        try
        {
            Marshal.StructureToPtr(info, local, false);
            UIntPtr written;
            if (!WriteProcessMemory(cachedProcess, cachedRemote, local, (UIntPtr)size, out written)) return -2;
            IntPtr result;
            IntPtr ok = SendMessageTimeout(list, LVM_HITTEST, IntPtr.Zero, cachedRemote, SMTO_ABORTIFHUNG | SMTO_BLOCK, 50, out result);
            if (ok == IntPtr.Zero) return -2;
            return result.ToInt32();
        }
        finally
        {
            Marshal.FreeHGlobal(local);
        }
    }

    private static bool IsEmptyDesktop(POINT pt)
    {
        IntPtr hit = WindowFromPoint(pt);
        if (hit == IntPtr.Zero) return false;

        string hitClass = ClassName(hit);
        if (hitClass == "Progman" || hitClass == "WorkerW")
        {
            return true;
        }

        IntPtr list = IntPtr.Zero;
        if (hitClass == "SHELLDLL_DefView")
        {
            list = FindListView(hit, 0);
            if (list == IntPtr.Zero) return false;
        }
        else
        {
            IntPtr cur = hit;
            for (int i = 0; i < 6 && cur != IntPtr.Zero; i++)
            {
                if (ClassName(cur) == "SysListView32")
                {
                    list = cur;
                    break;
                }
                cur = GetParent(cur);
            }
            if (list == IntPtr.Zero) return false;
        }

        bool shellView = false;
        IntPtr parent = GetParent(list);
        for (int i = 0; i < 6 && parent != IntPtr.Zero; i++)
        {
            string cls = ClassName(parent);
            if (cls == "SHELLDLL_DefView")
            {
                shellView = true;
                break;
            }
            if (cls == "Progman" || cls == "WorkerW") break;
            parent = GetParent(parent);
        }
        if (!shellView) return false;

        POINT client = pt;
        if (!ScreenToClient(list, ref client)) return false;
        return HitTestItem(list, client) == -1;
    }

    private static void ReplayClick()
    {
        INPUT[] inputs = new INPUT[2];
        inputs[0].type = INPUT_MOUSE;
        inputs[0].mi.dwFlags = MOUSEEVENTF_LEFTDOWN;
        inputs[0].mi.dwExtraInfo = (IntPtr)REPLAY_SIGNATURE;
        inputs[1].type = INPUT_MOUSE;
        inputs[1].mi.dwFlags = MOUSEEVENTF_LEFTUP;
        inputs[1].mi.dwExtraInfo = (IntPtr)REPLAY_SIGNATURE;
        SendInput((uint)inputs.Length, inputs, Marshal.SizeOf(typeof(INPUT)));
    }
}
"@
[DesktopDragHook]::Run()
`;

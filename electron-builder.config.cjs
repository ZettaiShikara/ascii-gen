const azureEndpoint = process.env.AZURE_SIGN_ENDPOINT;
const azureAccount = process.env.AZURE_CODE_SIGNING_ACCOUNT || process.env.AZURE_SIGN_ACCOUNT;
const azureProfile = process.env.AZURE_CODE_SIGNING_PROFILE || process.env.AZURE_SIGN_PROFILE;
const azurePublisher = process.env.AZURE_SIGN_PUBLISHER;

const hasAzureSigning = Boolean(
  azureEndpoint && azureAccount && azureProfile && azurePublisher,
);

// Optional classic cert signing (electron-builder `win.cscLink`); not needed for unsigned NSIS `.exe`.
const cscLink = process.env.CSC_LINK;
const cscKeyPassword = process.env.CSC_KEY_PASSWORD;
const hasCodeSigning = hasAzureSigning || Boolean(cscLink);
const appxPublisher = process.env.APPX_PUBLISHER || 'CN=ZettaiShikara';

/** @type {import('electron-builder').Configuration} */
module.exports = {
  appId: 'com.ZettaiShikara.ASCIIGen',
  productName: 'ASCII Gen',
  copyright: 'Copyright © 2026 ZettaiShikara',
  // Stable, URL-safe artifact filename, e.g. "ASCII-Gen-Setup-2.0.1.exe"; keeps generated latest.yml in sync.
  artifactName: 'ASCII-Gen-Setup-${version}.${ext}',
  // Smaller installer.
  compression: 'maximum',
  executableName: 'ASCII Gen',
  // Don't ship unused Chromium locale packs.
  electronLanguages: ['en-US'],
  // Reuse the Electron already installed via npm (no re-download of the binary).
  electronDist: 'node_modules/electron/dist',
  // Strip dev-only fields from the packaged package.json.
  removePackageScripts: true,
  removePackageKeywords: true,
  npmRebuild: false,
  // Update feed used by electron-updater + emitted latest.yml; `npm run dist` does NOT publish unless `--publish` is passed.
  publish: {
    provider: 'github',
    owner: 'ZettaiShikara',
    repo: 'ascii-gen',
    releaseType: 'release',
    private: false,
  },
  directories: {
    output: 'release',
    buildResources: 'build',
  },
  files: ['dist-main/**/*', 'dist-renderer/**/*', 'package.json'],
  asar: true,
  // Keep native binaries / any generated worker assets outside app.asar; nothing native ships today.
  asarUnpack: ['**/*.node', '**/*.dll', '**/*.exe'],
  // Extra files copied into resources/ alongside app.asar.
  extraResources: [
    { from: 'LICENSE', to: 'LICENSE' },
    { from: 'build/icon.ico', to: 'icon.ico' },
  ],
  win: {
    target: [
      { target: 'nsis', arch: ['x64'] },
      { target: 'portable', arch: ['x64'] },
    ],
    icon: 'build/icon.ico',
    // Least privilege: don't request admin rights.
    requestedExecutionLevel: 'asInvoker',
    legalTrademarks: 'ZettaiShikara',
    // Signing is opt-in; unsigned local builds work.
    signExecutable: hasCodeSigning,
    forceCodeSigning: hasCodeSigning,
    signAndEditExecutable: true,
    verifyUpdateCodeSignature: hasCodeSigning,
    ...(cscLink
      ? {
          cscLink,
          cscKeyPassword,
          signtoolOptions: {
            certificateFile: cscLink,
            certificatePassword: cscKeyPassword,
            // SHA-256 + RFC3161 timestamping; publisher subject can also match a cert.
            signingHashAlgorithms: ['sha256'],
            rfc3161TimeStampServer: process.env.SIGN_RFC3161_TIMESTAMP || 'http://timestamp.digicert.com',
            timeStampServer: process.env.SIGN_TIMESTAMP || 'http://timestamp.digicert.com',
            ...(process.env.CSC_SUBJECT_NAME ? { certificateSubjectName: process.env.CSC_SUBJECT_NAME } : {}),
            ...(process.env.CSC_SHA1 ? { certificateSha1: process.env.CSC_SHA1 } : {}),
            ...(process.env.SIGN_PUBLISHER_NAME ? { publisherName: process.env.SIGN_PUBLISHER_NAME } : {}),
            ...(process.env.SIGN_ADDITIONAL_CERT ? { additionalCertificateFile: process.env.SIGN_ADDITIONAL_CERT } : {}),
          },
        }
      : {}),
    ...(hasAzureSigning
      ? {
          azureSignOptions: {
            endpoint: azureEndpoint,
            codeSigningAccountName: azureAccount,
            certificateProfileName: azureProfile,
            publisherName: azurePublisher,
          },
        }
      : {}),
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    allowElevation: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    menuCategory: 'ASCII Gen',
    shortcutName: 'ASCII Gen',
    uninstallDisplayName: 'ASCII Gen',
    // Smaller update packages (.blockmap) for differential downloads.
    differentialPackage: true,
    unicode: true,
    // Show "Finish -> run app".
    runAfterFinish: true,
    // SmartScreen/UAC friendly messaging; app icon used for installer + uninstaller.
    installerIcon: 'build/icon.ico',
    uninstallerIcon: 'build/icon.ico',
    // Custom art + custom NSIS hooks.
    installerSidebar: 'build/installerSidebar.bmp',
    uninstallerSidebar: 'build/uninstallerSidebar.bmp',
    installerHeader: 'build/installerHeader.bmp',
    include: 'build/installer.nsh',
    // Language picker + ship the project's source license page.
    displayLanguageSelector: true,
    license: 'LICENSE',
    warningsAsErrors: false,
    deleteAppDataOnUninstall: false,
    packElevateHelper: true,
  },
  portable: {
    artifactName: 'ASCII-Gen-Portable-${version}.${ext}',
    unicode: true,
  },
  // Optional MSI target (`npm run dist:msi`); needs WiX (downloaded by electron-builder).
  msi: {
    artifactName: 'ASCII-Gen-${version}.${ext}',
    perMachine: false,
    oneClick: false,
    menuCategory: 'ASCII Gen',
    shortcutName: 'ASCII Gen',
    runAfterFinish: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    upgradeCode: '6f2b1a3e-4c5d-4e6f-8a9b-0c1d2e3f4a5b',
  },
  // Optional Windows Store target (`npm run dist:appx`); needs Windows SDK (makeappx/signtool).
  appx: {
    artifactName: 'ASCII-Gen-${version}.${ext}',
    identityName: 'ZettaiShikara.ASCIIGen',
    applicationId: 'ASCIIGen',
    publisher: appxPublisher,
    publisherDisplayName: 'ZettaiShikara',
    displayName: 'ASCII Gen',
    backgroundColor: '#090c10',
    languages: ['en-US'],
    capabilities: ['runFullTrust'],
  },
  fileAssociations: [
    { ext: 'obj', name: 'OBJ 3D Model', description: 'Wavefront OBJ 3D Model', role: 'Viewer' },
    { ext: 'glb', name: 'GLB 3D Model', description: 'Binary glTF 3D Model', role: 'Viewer' },
    { ext: 'gltf', name: 'glTF 3D Model', description: 'glTF 3D Model', role: 'Viewer' },
    { ext: 'stl', name: 'Stereolithography 3D Model', description: 'Stereolithography 3D Model', role: 'Viewer' },
  ],
};

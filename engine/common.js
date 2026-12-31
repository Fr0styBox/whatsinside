// Everyday files that have no reader here yet. They are recognised, so that nobody
// is told "unknown" about something every computer can open.
const list = [
  ['47 49 46 38', 'GIF picture', 'gif', 'Any browser opens it.'],
  ['25 50 44 46', 'PDF document', 'pdf', 'Any browser opens it.'],
  ['49 44 33', 'MP3 sound', 'mp3', 'Any player opens it.'],
  ['FF FB', 'MP3 sound', 'mp3', 'Any player opens it.'],
  ['4F 67 67 53', 'Ogg sound or video', 'ogg', 'Browsers and VLC open it.'],
  ['66 4C 61 43', 'FLAC sound', 'flac', 'Browsers and VLC open it.'],
  ['37 7A BC AF 27 1C', '7-Zip archive', '7z', '7-Zip, Keka or The Unarchiver open it.'],
  ['52 61 72 21 1A 07', 'RAR archive', 'rar', '7-Zip, WinRAR or The Unarchiver open it.'],
  ['42 5A 68', 'bzip2 packed file', 'bz2', '7-Zip and tar open it.'],
  ['FD 37 7A 58 5A 00', 'xz packed file', 'xz', '7-Zip and tar open it.'],
  ['28 B5 2F FD', 'Zstandard packed file', 'zst', 'The zstd command and 7-Zip open it.'],
  ['04 22 4D 18', 'LZ4 packed file', 'lz4', 'The lz4 command opens it.'],
  ['4D 5A', 'Windows program (EXE or DLL)', 'exe', 'It runs on Windows. Only run it when you trust where it came from.'],
  ['7F 45 4C 46', 'Linux program (ELF)', '', 'It runs on Linux. Only run it when you trust where it came from.'],
  ['CF FA ED FE', 'macOS program (Mach-O)', '', 'It runs on a Mac. Only run it when you trust where it came from.'],
  ['CA FE BA BE', 'Java class or macOS program for several processors', 'class', 'Java or macOS runs it.'],
  ['00 61 73 6D', 'WebAssembly program', 'wasm', 'Browsers and Node run it.'],
  ['1A 45 DF A3', 'Matroska or WebM video', 'mkv', 'VLC opens it.'],
  ['46 4C 56 01', 'Flash video', 'flv', 'VLC opens it.'],
  ['49 49 2A 00', 'TIFF picture or camera raw picture', 'tif', 'Most picture programs open it.'],
  ['4D 4D 00 2A', 'TIFF picture or camera raw picture', 'tif', 'Most picture programs open it.'],
  ['42 4D', 'BMP picture', 'bmp', 'Any picture program opens it.'],
  ['38 42 50 53', 'Photoshop picture', 'psd', 'Photoshop, GIMP and Photopea open it.'],
  ['77 4F 46 46', 'Web font', 'woff', 'Browsers use it.'],
  ['77 4F 46 32', 'Web font', 'woff2', 'Browsers use it.'],
  ['00 01 00 00', 'TrueType font', 'ttf', 'Double-click it to see the letters.'],
  ['4F 54 54 4F', 'OpenType font', 'otf', 'Double-click it to see the letters.'],
  ['21 3C 61 72 63 68 3E 0A', 'Unix archive (.a or .deb)', 'deb', 'The ar command opens it.'],
  ['4D 53 43 46', 'Windows cabinet archive', 'cab', 'Windows and 7-Zip open it.'],
  ['D4 C3 B2 A1', 'Network recording', 'pcap', 'Wireshark opens it.'],
  ['0A 0D 0D 0A', 'Network recording', 'pcapng', 'Wireshark opens it.'],
  ['7B 5C 72 74 66', 'RTF document', 'rtf', 'Word, WordPad and LibreOffice open it.'],
  ['49 53 63 28', 'InstallShield archive', 'cab', 'The unshield command opens it.'],
  ['52 45 44 47', 'Windows registry settings', 'reg', ''],
  ['72 65 67 66', 'Windows registry', 'dat', 'Registry Explorer opens it.'],
  ['45 6C 66 46 69 6C 65', 'Windows event log', 'evtx', 'The Event Viewer in Windows opens it.'],
].map(([bytes, name, ext, tip]) => ({ bytes: bytes.split(' ').map((x) => parseInt(x, 16)), name, ext, tip }))

const LATER = [
  { at: 257, words: 'ustar', name: 'tar archive', ext: 'tar', tip: 'The tar command and 7-Zip open it.' },
  { at: 4, words: 'ftypheic', name: 'HEIC photo', ext: 'heic', tip: 'Apple devices open it. On Windows you need the HEIF extension.' },
  { at: 4, words: 'ftypavif', name: 'AVIF picture', ext: 'avif', tip: 'Browsers open it.' },
  { at: 4, words: 'ftyp', name: 'MP4 video or sound', ext: 'mp4', tip: 'Any browser or player opens it.' },
  { at: 8, words: 'WAVE', name: 'WAV sound', ext: 'wav', tip: 'Any player opens it.' },
  { at: 8, words: 'WEBP', name: 'WebP picture', ext: 'webp', tip: 'Any browser opens it.' },
  { at: 8, words: 'AVI ', name: 'AVI video', ext: 'avi', tip: 'VLC opens it.' },
  { at: 128, words: 'DICM', name: 'medical picture (DICOM)', ext: 'dcm', tip: 'A DICOM viewer such as Horos or Weasis opens it.' },
]

export function common(bytes) {
  for (const { at, words, ...rest } of LATER) if ([...words].every((c, i) => bytes[at + i] === c.charCodeAt(0))) return rest
  for (const { bytes: want, ...rest } of list) if (want.every((b, i) => bytes[i] === b)) return rest
  return null
}

/** Signatures worth looking for in the middle of a file nobody knows. Short ones would be found everywhere. */
export const HIDDEN = [
  ['PNG picture', 'png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ['JPEG picture', 'jpg', [0xff, 0xd8, 0xff, 0xe0]],
  ['JPEG picture', 'jpg', [0xff, 0xd8, 0xff, 0xe1]],
  ['ZIP archive', 'zip', [0x50, 0x4b, 0x03, 0x04]],
  ['gzip packed data', 'gz', [0x1f, 0x8b, 0x08, 0x00]],
  ['SQLite database', 'db', [...'SQLite format 3\0'].map((c) => c.charCodeAt(0))],
  ['Ogg sound', 'ogg', [0x4f, 0x67, 0x67, 0x53, 0x00, 0x02]],
  ['PDF document', 'pdf', [0x25, 0x50, 0x44, 0x46, 0x2d]],
  ['OpenType font', 'otf', [0x4f, 0x54, 0x54, 0x4f, 0x00]],
  ['Office file from before 2007', 'ole', [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]],
]

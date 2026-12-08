// One change to ggml for Linux: big buffers come from mmap, not from posix_memalign.
//
// Electron on Linux replaces malloc with Chromium's PartitionAlloc, which stops the process
// (SIGTRAP, exit code 133) when an aligned allocation is about 1 GiB or more, even with memory to
// spare. The speech engine asks for exactly that: one buffer for all the weights of the model
// (about 1 GB for large-v3 q5_0). Measured on Ubuntu 22.04 / Electron 45: posix_memalign is fine
// up to 1000 MiB and dies at 1100 MiB; malloc dies at 2300 MiB; plain Node has no limit.
//
// mmap is the kernel's own allocator, so the shim never sees the request: the same pages, a
// whole-page alignment, and munmap on release. Windows and macOS are not touched.

const MARKER = 'EVIDRA_MAP_MIN';

const HELPERS = `#if defined(__linux__)
// Evidra: Electron's allocator cannot take one aligned block of about 1 GiB; ask the kernel instead
#include <sys/mman.h>
#define EVIDRA_MAP_MIN ((size_t) 256 << 20)
static int evidra_map_alloc(void ** out, size_t size) {
    void * p = mmap(NULL, size, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (p == MAP_FAILED) {
        return ENOMEM;
    }
    *out = p;
    return 0;
}
#endif

void * ggml_aligned_malloc(size_t size) {`;

const ALLOC_FROM = '    int result = posix_memalign(&aligned_memory, alignment, size);\n  #endif';
const ALLOC_TO = `  #elif defined(__linux__)
    int result = size >= EVIDRA_MAP_MIN ? evidra_map_alloc(&aligned_memory, size)
                                        : posix_memalign(&aligned_memory, alignment, size);
  #else
    int result = posix_memalign(&aligned_memory, alignment, size);
  #endif`;

const FREE_FROM = '#else\n    free(ptr);\n#endif\n}';
const FREE_TO = `#elif defined(__linux__)
    if (ptr != NULL) {
        if (size >= EVIDRA_MAP_MIN) {
            munmap(ptr, size);
        } else {
            free(ptr);
        }
    }
#else
    free(ptr);
#endif
}`;

/** Returns ggml.c with the Linux allocator change, or the same text if it is already there. */
export function patchGgml(original) {
  if (original.includes(MARKER)) return original;
  // a Windows checkout has CRLF line ends: patch on LF text, give back what the file used
  const crlf = original.includes('\r\n');
  const text = crlf ? original.replaceAll('\r\n', '\n') : original;
  const prefix = 'void * ggml_aligned_malloc(size_t size) {';
  const found = [prefix, ALLOC_FROM, FREE_FROM].every((piece) => text.split(piece).length === 2);
  if (!found) {
    throw new Error(
      'ggml.c is not the whisper.cpp v1.9.1 this change was written for (ggml_aligned_malloc).',
    );
  }
  // the else-branch of the allocation is rewritten as "#elif linux ... #else ... #endif"; its
  // original "#else" line sits right before ALLOC_FROM, so it becomes the "#elif" of ALLOC_TO
  const patched = text
    .replace(prefix, HELPERS)
    .replace('  #else\n' + ALLOC_FROM, ALLOC_TO)
    .replace(FREE_FROM, FREE_TO);
  return crlf ? patched.replaceAll('\n', '\r\n') : patched;
}

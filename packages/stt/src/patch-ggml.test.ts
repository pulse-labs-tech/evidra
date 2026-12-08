import { describe, expect, it } from 'vitest';
import { patchGgml } from '../native/patch-ggml.mjs';

// the shape of whisper.cpp v1.9.1 ggml.c around its aligned allocator
const GGML = `
void * ggml_aligned_malloc(size_t size) {
#if defined(_MSC_VER) || defined(__MINGW32__)
    return _aligned_malloc(size, 64);
#else
    void * aligned_memory = NULL;
  #ifdef GGML_USE_CPU_HBM
    int result = hbw_posix_memalign(&aligned_memory, 64, size);
  #elif TARGET_OS_OSX
    int result = vm_allocate_stub();
  #else
    int result = posix_memalign(&aligned_memory, alignment, size);
  #endif
    return result ? NULL : aligned_memory;
#endif
}

void ggml_aligned_free(void * ptr, size_t size) {
#if defined(_MSC_VER) || defined(__MINGW32__)
    _aligned_free(ptr);
#elif TARGET_OS_OSX
    vm_deallocate_stub(ptr, size);
#else
    free(ptr);
#endif
}
`;

describe('patchGgml', () => {
  it('sends big Linux buffers to mmap and leaves every other platform alone', () => {
    const patched = patchGgml(GGML);
    expect(patched).toContain('#elif defined(__linux__)');
    expect(patched).toContain('evidra_map_alloc(&aligned_memory, size)');
    expect(patched).toContain('munmap(ptr, size)');
    // the Windows and macOS branches are the same text
    expect(patched).toContain('return _aligned_malloc(size, 64);');
    expect(patched).toContain('vm_deallocate_stub(ptr, size);');
    // small buffers still come from posix_memalign, and the fallback keeps its own branch
    expect(patched).toContain(': posix_memalign(&aligned_memory, alignment, size);');
  });

  it('is applied once', () => {
    const once = patchGgml(GGML);
    expect(patchGgml(once)).toBe(once);
  });

  it('keeps the line endings of the file', () => {
    const crlf = patchGgml(GGML.replaceAll('\n', '\r\n'));
    expect(crlf.replaceAll('\r\n', '')).not.toContain('\n');
    expect(crlf.replaceAll('\r\n', '\n')).toBe(patchGgml(GGML));
  });

  it('refuses a ggml it was not written for', () => {
    expect(() => patchGgml('int main() { return 0; }')).toThrow('not the whisper.cpp v1.9.1');
  });
});

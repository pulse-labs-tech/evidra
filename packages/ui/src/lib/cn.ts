// Joins class names so later ones override earlier ones of the same utility
// group (`cn('px-3 inline-flex', 'px-1 grid')` → `'px-1 grid'`). Plain string
// concatenation can't do this: which Tailwind utility wins is decided by its
// position in the generated CSS, not by its position in `className`.

import { type ClassNameValue, twMerge } from 'tailwind-merge';

export const cn = (...classes: ClassNameValue[]) => twMerge(...classes);

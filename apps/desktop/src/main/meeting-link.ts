// evidra://meeting/new?title=…&url=https://… — what the browser extension
// opens this app with. Anything else, or a value that does not validate, is
// dropped: a link from outside is input, never a command.

import { z } from 'zod';
import type { MeetingLink } from '../shared/api';

const Params = z.object({
  title: z.string().trim().max(200).optional(),
  url: z
    .url({ protocol: /^https$/ })
    .max(2000)
    .optional(),
});

/** The first evidra:// argument that is a valid new-meeting link. */
export function parseMeetingLink(args: readonly string[]): MeetingLink | null {
  for (const arg of args) {
    if (!arg.startsWith('evidra://')) continue;
    let link: URL;
    try {
      link = new URL(arg);
    } catch {
      continue;
    }
    if (link.hostname !== 'meeting' || link.pathname.replace(/\/$/, '') !== '/new') continue;
    const parsed = Params.safeParse({
      title: link.searchParams.get('title') ?? undefined,
      url: link.searchParams.get('url') ?? undefined,
    });
    if (parsed.success) return parsed.data;
    return {};
  }
  return null;
}

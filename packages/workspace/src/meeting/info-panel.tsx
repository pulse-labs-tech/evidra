// "Info": the meeting itself. Its cover (and the way to change it), its title
// (renamed in place), when it was recorded and for how long, where it came from
// and how it is kept, then the recording's player. Playback belongs to the
// screen, not to this panel: switching panels keeps it playing.

import { formatMeetingDate, type Meeting, RECORDED_TAG, UPLOADED_TAG } from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { Badge, Icon, MeetingCover } from '@evidra/ui';
import { commonMessages } from '../messages/common';
import { meetingMessages } from '../messages/meeting';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';
import { AudioPlayer } from './audio-player';
import { MeetingTitle } from './meeting-title';
import { sourceGlyph } from './source-glyph';
import type { Playback } from './use-playback';

export function InfoPanel({
  meeting,
  playback,
  peaks,
}: {
  meeting: Meeting;
  playback: Playback;
  peaks: number[] | undefined;
}) {
  const msg = useMessages(meetingMessages);
  const common = useMessages(commonMessages);
  const locale = useLocale();
  const { encryption } = useServices().platform;
  const { openDialog } = useUiActions();
  return (
    <>
      <div className="flex items-start gap-3">
        <button
          type="button"
          aria-label={msg.changeCover}
          onClick={() => openDialog({ id: 'meeting-cover', meetingId: meeting.id })}
          className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-line outline-none transition-[border-color] duration-150 hover:border-line-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas motion-reduce:transition-none"
        >
          <MeetingCover
            seed={meeting.id}
            cover={meeting.cover}
            className="transition-transform duration-500 ease-out-expo group-hover:scale-105 motion-reduce:transition-none"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors duration-150 group-hover:bg-subtle"
          >
            <Icon name="edit" className="h-3 w-3" />
          </span>
        </button>
        <div className="min-w-0 flex-1">
          {/* keyed: a rename form opened on one meeting never carries over to another */}
          <MeetingTitle key={meeting.id} meetingId={meeting.id} title={meeting.title} />
          <p className="mt-1 text-xs text-secondary">
            {formatMeetingDate(meeting.startedAt, locale)} · {msg.minutes(meeting.durationMinutes)}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge icon={sourceGlyph(meeting.tag)}>
          {meeting.tag === RECORDED_TAG
            ? msg.info.recordedLive
            : meeting.tag === UPLOADED_TAG
              ? msg.info.uploaded
              : common.tag(meeting.tag)}
        </Badge>
        {/* "encrypted" only where it is: the browser demo keeps data unencrypted */}
        <Badge icon="shield">
          {encryption?.state === 'encrypted' ? msg.encryptedOnDevice : msg.storedOnDevice}
        </Badge>
      </div>
      <AudioPlayer
        className="static mt-5"
        playback={playback}
        peaks={peaks}
        note={msg.playerNote}
      />
      <div className="mt-5 border-t border-line pt-4">
        <p className="flex gap-2 text-sm">
          <Icon name="check" className="text-success" />
          {msg.processing.done}
        </p>
        <p className="mt-1 text-xs leading-5 text-secondary">{msg.processing.pending}</p>
      </div>
    </>
  );
}

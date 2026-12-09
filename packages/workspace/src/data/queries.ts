// Server state: one queryOptions factory per read, one hook per write. Route
// loaders prefetch with the same options the screens read with, so a
// navigation never shows a loading flash for data the loader already has.

import type {
  ActionItem,
  ActionItemPatch,
  Automation,
  IntegrationId,
  MeetingCoverStyle,
  Profile,
} from '@evidra/core';
import { getMessages } from '@evidra/i18n';
import { queryOptions, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { meetingMessages } from '../messages/meeting';
import { useServices } from '../services';

export const keys = {
  all: ['workspace'] as const,
  meetings: () => [...keys.all, 'meetings'] as const,
  meeting: (id: string) => [...keys.meetings(), id] as const,
  segments: (id: string) => [...keys.meeting(id), 'segments'] as const,
  peaks: (id: string, bars: number) => [...keys.meeting(id), 'peaks', bars] as const,
  actionItems: (meetingId?: string) => [...keys.all, 'action-items', meetingId ?? 'all'] as const,
  summary: (id: string) => [...keys.meeting(id), 'summary'] as const,
  notes: (id: string) => [...keys.meeting(id), 'notes'] as const,
  activity: (id: string) => [...keys.meeting(id), 'activity'] as const,
  profile: () => [...keys.all, 'profile'] as const,
  connections: () => [...keys.all, 'connections'] as const,
  automation: () => [...keys.all, 'automation'] as const,
};

type Services = ReturnType<typeof useServices>;

export const queries = {
  meetings: ({ repository }: Services) =>
    queryOptions({ queryKey: keys.meetings(), queryFn: () => repository.listMeetings() }),
  meeting: ({ repository }: Services, id: string) =>
    queryOptions({ queryKey: keys.meeting(id), queryFn: () => repository.getMeeting(id) }),
  segments: ({ repository }: Services, id: string) =>
    queryOptions({ queryKey: keys.segments(id), queryFn: () => repository.listSegments(id) }),
  /** the recording's waveform; a finished recording never changes */
  peaks: ({ platform }: Services, id: string, bars: number) =>
    queryOptions({
      queryKey: keys.peaks(id, bars),
      queryFn: () => platform.recordings?.peaks(id, bars) ?? null,
      staleTime: Infinity,
    }),
  actionItems: ({ repository }: Services, meetingId?: string) =>
    queryOptions({
      queryKey: keys.actionItems(meetingId),
      queryFn: () => repository.listActionItems(meetingId),
    }),
  summary: ({ repository }: Services, id: string) =>
    queryOptions({ queryKey: keys.summary(id), queryFn: () => repository.getSummary(id) }),
  notes: ({ repository }: Services, id: string) =>
    queryOptions({ queryKey: keys.notes(id), queryFn: () => repository.getNotes(id) }),
  activity: ({ repository }: Services, id: string) =>
    queryOptions({ queryKey: keys.activity(id), queryFn: () => repository.listActivity(id) }),
  profile: ({ repository }: Services) =>
    queryOptions({ queryKey: keys.profile(), queryFn: () => repository.getProfile() }),
  connections: ({ repository }: Services) =>
    queryOptions({ queryKey: keys.connections(), queryFn: () => repository.listConnections() }),
  automation: ({ repository }: Services) =>
    queryOptions({ queryKey: keys.automation(), queryFn: () => repository.getAutomation() }),
};

/** Optimistic: the checkbox/owner/due change shows at once and rolls back on failure. */
export function useUpdateActionItem() {
  const { repository } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ActionItemPatch }) =>
      repository.updateActionItem(id, patch),
    onMutate: async ({ id, patch }) => {
      const prefix = [...keys.all, 'action-items'];
      await client.cancelQueries({ queryKey: prefix });
      const previous = client.getQueriesData<ActionItem[]>({ queryKey: prefix });
      client.setQueriesData<ActionItem[]>({ queryKey: prefix }, (items) =>
        items?.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      );
      return { previous };
    },
    onError: (_error, _vars, context) =>
      context?.previous.forEach(([key, data]) => client.setQueryData(key, data)),
    onSettled: () => client.invalidateQueries({ queryKey: [...keys.all, 'action-items'] }),
  });
}

export function useSaveSummary(meetingId: string) {
  const { repository } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (text: string) => {
      const summary = await repository.saveSummary(meetingId, text);
      await repository.logActivity(
        meetingId,
        getMessages(meetingMessages).activity.summaryEdited(summary.version),
      );
      return summary;
    },
    onSuccess: (summary) => {
      client.setQueryData(keys.summary(meetingId), summary);
      void client.invalidateQueries({ queryKey: keys.activity(meetingId) });
    },
  });
}

export function useSaveNotes(meetingId: string) {
  const { repository } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (text: string) => repository.saveNotes(meetingId, text),
    onMutate: (text) => client.setQueryData(keys.notes(meetingId), text),
  });
}

export function useLogActivity() {
  const { repository } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ meetingId, message }: { meetingId: string | null; message: string }) =>
      repository.logActivity(meetingId, message),
    onSuccess: (entry) =>
      client.invalidateQueries({
        queryKey: entry.meetingId ? keys.activity(entry.meetingId) : keys.meetings(),
      }),
  });
}

export function useSaveProfile() {
  const { repository } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (profile: Profile) => repository.saveProfile(profile),
    onSuccess: (profile) => client.setQueryData(keys.profile(), profile),
  });
}

export function useSetConnected() {
  const { repository } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, connected }: { id: IntegrationId; connected: boolean }) =>
      repository.setConnected(id, connected),
    onSuccess: (connections) => client.setQueryData(keys.connections(), connections),
  });
}

export function useUpdateAutomation() {
  const { repository } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Automation>) => repository.updateAutomation(patch),
    onSuccess: (automation) => client.setQueryData(keys.automation(), automation),
  });
}

export function useRenameMeeting(meetingId: string) {
  const { repository } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (title: string) => repository.renameMeeting(meetingId, title),
    onSuccess: (meeting) => {
      client.setQueryData(keys.meeting(meetingId), meeting);
      void client.invalidateQueries({ queryKey: keys.meetings(), exact: true });
    },
  });
}

/** Saves the cover the person chose (`null`: the automatic one); every list shows it at once. */
export function useSetMeetingCover(meetingId: string) {
  const { repository } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (cover: MeetingCoverStyle | null) => repository.setMeetingCover(meetingId, cover),
    onSuccess: (meeting) => {
      client.setQueryData(keys.meeting(meetingId), meeting);
      void client.invalidateQueries({ queryKey: keys.meetings(), exact: true });
    },
  });
}

/** The meeting and everything attached to it, with its recording on this device. */
export function useDeleteMeeting() {
  const { repository, platform } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (meetingId: string) => {
      await repository.deleteMeeting(meetingId);
      await platform.recordings?.delete(meetingId);
    },
    onSuccess: (_, meetingId) => {
      client.removeQueries({ queryKey: keys.meeting(meetingId) });
      return client.invalidateQueries({ queryKey: keys.all });
    },
  });
}

export function useResetLocalData() {
  const { repository, platform } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await repository.resetLocalData();
      await platform.recordings?.clear();
    },
    onSuccess: () => client.invalidateQueries({ queryKey: keys.all }),
  });
}

export const prefetchMeeting = (client: QueryClient, services: Services, id: string) =>
  Promise.all([
    client.ensureQueryData(queries.meeting(services, id)),
    client.ensureQueryData(queries.segments(services, id)),
  ]);

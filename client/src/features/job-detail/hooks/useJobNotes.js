import { useCallback, useEffect, useMemo, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import useToast from "@/hooks/useToast";
import { api, getApiError } from "@/lib/api";
import { useAuth } from "@/features/auth/context/useAuth";
import {
  beginJobCacheMutation,
  rollbackJobCacheMutation,
  settleJobCacheMutation,
} from "@/features/jobs/utils/optimisticJobCache";

export default function useJobNotes(jobId, onCountChange) {
  const { show } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ["job-notes", user?.id, String(jobId)], [jobId, user?.id]);
  const detailKey = useMemo(() => ["job-detail", user?.id, String(jobId)], [jobId, user?.id]);
  const countRef = useRef(onCountChange);

  useEffect(() => {
    countRef.current = onCountChange;
  });

  const query = useQuery({
    queryKey,
    queryFn: async () => (await api.get(`/jobs/${jobId}/notes`)).data.notes,
    enabled: user?.id != null && jobId != null,
    retry: false,
  });
  const notes = query.data ?? [];

  useEffect(() => {
    if (query.data) countRef.current?.("notes", query.data.length);
  }, [query.data]);

  const updateDetail = useCallback((next) => {
    queryClient.setQueryData(detailKey, (previous) =>
      previous
        ? { ...previous, notes: next, counts: { ...previous.counts, notes: next.length } }
        : previous,
    );
    countRef.current?.("notes", next.length);
  }, [detailKey, queryClient]);

  const mutation = useMutation({
    mutationFn: async ({ type, noteId, text, patch, note }) => {
      if (type === "add") return (await api.post(`/jobs/${jobId}/notes`, { text })).data;
      if (type === "restore") {
        let restored = (await api.post(`/jobs/${jobId}/notes`, { text: note.text })).data;
        if (note.pinned) {
          restored = (await api.patch(`/jobs/${jobId}/notes/${restored.id}`, { pinned: true })).data;
        }
        return restored;
      }
      if (type === "edit") return (await api.patch(`/jobs/${jobId}/notes/${noteId}`, patch)).data;
      await api.delete(`/jobs/${jobId}/notes/${noteId}`);
      return null;
    },
    onMutate: async (variables) => {
      const context = await beginJobCacheMutation(queryClient, user?.id, [queryKey, detailKey]);
      const previous = queryClient.getQueryData(queryKey) ?? [];
      const temporaryId = variables.temporaryId;
      const current = previous.find((item) => String(item.id) === String(variables.noteId));
      let next;

      if (variables.type === "add" || variables.type === "restore") {
        const source = variables.type === "restore" ? variables.note : {};
        next = [{ ...source, id: temporaryId, text: variables.text ?? source.text, createdAt: new Date().toISOString(), edited: false }, ...previous];
      } else if (variables.type === "edit") {
        next = previous.map((item) =>
          String(item.id) === String(variables.noteId) ? { ...item, ...variables.patch } : item,
        );
      } else {
        next = previous.filter((item) => String(item.id) !== String(variables.noteId));
      }

      queryClient.setQueryData(queryKey, next);
      updateDetail(next);

      const message = {
        add: "Note added.",
        restore: "Note restored.",
        edit: "Note updated.",
        remove: "Note deleted.",
      }[variables.type];
      show(message, variables.type === "remove"
        ? { duration: 10_000, action: { label: "Undo", onClick: () => restore(current) } }
        : { duration: 3000 });
      variables.onOptimistic?.();
      return { ...context, temporaryId, previous };
    },
    onSuccess: (saved, variables, context) => {
      if (!saved || variables.type === "remove") return;
      const savedNote = saved.note ?? saved;
      const id = variables.type === "add" || variables.type === "restore"
        ? context.temporaryId
        : variables.noteId;
      const next = (queryClient.getQueryData(queryKey) ?? []).map((item) =>
        String(item.id) === String(id) ? savedNote : item,
      );
      queryClient.setQueryData(queryKey, next);
      updateDetail(next);
    },
    onError: (error, variables, context) => {
      rollbackJobCacheMutation(queryClient, context);
      queryClient.setQueryData(queryKey, context?.previous ?? []);
      updateDetail(context?.previous ?? []);
      show(getApiError(error).message);
      variables.onError?.(error);
    },
    onSettled: async () => {
      await settleJobCacheMutation(queryClient, user?.id, [queryKey, detailKey]);
    },
  });

  const temporaryId = () => `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const add = (text, callbacks = {}) => mutation.mutate({ type: "add", text, temporaryId: temporaryId(), ...callbacks });
  const edit = (noteId, patch, callbacks = {}) => mutation.mutate({ type: "edit", noteId, patch, ...callbacks });
  const togglePin = (noteId, pinned) => edit(noteId, { pinned });
  const restore = (note, callbacks = {}) => mutation.mutate({ type: "restore", note, temporaryId: temporaryId(), ...callbacks });
  const remove = (noteId, callbacks = {}) => mutation.mutate({ type: "remove", noteId, ...callbacks });

  return {
    status: query.isPending ? "loading" : query.isError ? "error" : "success",
    notes,
    saving: mutation.isPending,
    retry: () => query.refetch(),
    add,
    edit,
    togglePin,
    remove,
    restore,
  };
}

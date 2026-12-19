import {
  CONTENT_TYPES,
  createContentSchema,
  detectContentType,
  parseHttpUrl,
  updateContentSchema,
  type ContentType,
  type ContentView,
} from "@mindmark/shared";
import { useState, type FormEvent } from "react";
import { errorMessage, fieldErrors } from "../api/errors";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
import { Input, Select } from "../components/ui/Input";
import { validate } from "../lib/validate";
import { parseTags, TYPE_LABELS } from "./content-types";
import { useCreateContent, useUpdateContent } from "./useContents";

interface ContentFormModalProps {
  /** The card to edit; left out to add a new one. */
  editing?: ContentView;
  onClose: () => void;
}

/** Add a card, or edit one: its title, type and tags (the link can't change). */
export function ContentFormModal({ editing, onClose }: ContentFormModalProps) {
  const [url, setUrl] = useState(editing?.url ?? "");
  const [title, setTitle] = useState(editing?.title ?? "");
  // "" = detect from the link (adding only).
  const [type, setType] = useState<ContentType | "">(editing?.type ?? "");
  const [tags, setTags] = useState(editing?.tags.join(", ") ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const create = useCreateContent();
  const update = useUpdateContent();
  const mutation = editing ? update : create;

  const detected = parseHttpUrl(url.trim()) ? detectContentType(url.trim()) : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    const handlers = {
      onSuccess: onClose,
      onError: (error: unknown) => setErrors(fieldErrors(error)),
    };
    const fields = { title, type: type || undefined, tags: parseTags(tags) };
    if (editing) {
      const result = validate(updateContentSchema, fields);
      if (!result.ok) return setErrors(result.errors);
      setErrors({});
      update.mutate({ id: editing.id, changes: result.data }, handlers);
    } else {
      const result = validate(createContentSchema, { ...fields, url });
      if (!result.ok) return setErrors(result.errors);
      setErrors({});
      create.mutate(result.data, handlers);
    }
  }

  const tagError = Object.entries(errors).find(([field]) => field.startsWith("tags"))?.[1];
  const formError = mutation.isError && !Object.keys(errors).length ? errorMessage(mutation.error) : undefined;

  const typeOptions = [
    ...(editing ? [] : [{ value: "" as const, label: `Detect from link${detected ? ` (${TYPE_LABELS[detected].one})` : ""}` }]),
    ...CONTENT_TYPES.map((t) => ({ value: t, label: TYPE_LABELS[t].one })),
  ];

  return (
    <Dialog
      title={editing ? "Edit card" : "Add a card"}
      description={editing ? undefined : "Save a tweet, video, article or document."}
      onClose={onClose}
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {editing ? (
          <div className="rounded-lg bg-surface-muted px-3 py-2 text-sm">
            <p className="break-all text-muted">{editing.url}</p>
            <p className="mt-1 text-xs text-muted">To change the link, delete this card and add it again.</p>
          </div>
        ) : (
          <Input
            label="Link"
            type="url"
            name="url"
            placeholder="https://…"
            value={url}
            onChange={setUrl}
            error={errors.url}
            autoFocus
          />
        )}
        <Input label="Title" name="title" value={title} onChange={setTitle} error={errors.title} />
        <Select label="Type" value={type} onChange={setType} options={typeOptions} error={errors.type} />
        <Input
          label="Tags"
          hint="Separated by commas"
          name="tags"
          placeholder="ai, reading"
          value={tags}
          onChange={setTags}
          error={tagError}
        />
        {formError && (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}
        <div className="mt-2 flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" loading={mutation.isPending}>
            {editing ? "Save" : "Add card"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

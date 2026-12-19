import {
  CONTENT_TYPES,
  createContentSchema,
  detectContentType,
  parseHttpUrl,
  updateContentSchema,
  type ContentType,
  type ContentView,
} from "@mindmark/shared";
import { useId, useState, type FormEvent } from "react";
import { errorMessage, fieldErrors } from "../api/errors";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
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
  const typeId = useId();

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

  return (
    <Modal title={editing ? "Edit card" : "Add a card"} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {editing ? (
          <p className="m-2 text-sm text-gray-600 break-all">
            Link: {editing.url}
            <br />
            <span className="text-xs">To change the link, delete this card and add it again.</span>
          </p>
        ) : (
          <Input
            label="Link"
            type="url"
            name="url"
            placeholder="https://…"
            value={url}
            onChange={setUrl}
            error={errors.url}
          />
        )}
        <Input label="Title" name="title" value={title} onChange={setTitle} error={errors.title} />
        <div className="m-2">
          <label htmlFor={typeId} className="block text-sm text-gray-700 mb-1">
            Type
          </label>
          <select
            id={typeId}
            value={type}
            onChange={(e) => setType(e.target.value as ContentType | "")}
            className="w-full px-4 py-2 border border-gray-300 rounded"
          >
            {!editing && (
              <option value="">
                Detect from link{detected ? ` (${TYPE_LABELS[detected].one})` : ""}
              </option>
            )}
            {CONTENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABELS[t].one}
              </option>
            ))}
          </select>
          {errors.type && <p className="text-sm text-red-600 mt-1">{errors.type}</p>}
        </div>
        <Input
          label="Tags (separated by commas)"
          name="tags"
          placeholder="ai, reading"
          value={tags}
          onChange={setTags}
          error={tagError}
        />
        {formError && (
          <p role="alert" className="text-sm text-red-600 m-2">
            {formError}
          </p>
        )}
        <div className="flex justify-end gap-2 m-2">
          <Button variant="secondary" text="Cancel" onClick={onClose} />
          <Button
            type="submit"
            variant="primary"
            text={mutation.isPending ? "Saving…" : editing ? "Save" : "Add card"}
            loading={mutation.isPending}
          />
        </div>
      </form>
    </Modal>
  );
}

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { SPEC_TITLE_MAX_CHARS } from "@/lib/limits";

/** Monte com `key` pela spec: o campo começa com o título atual de cada uma. */
export function RenameSpecDialog({
  currentTitle,
  saving,
  onSave,
  onClose,
}: {
  currentTitle: string;
  saving: boolean;
  onSave: (title: string) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(currentTitle);
  const trimmed = title.trim();

  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title="Editar título da spec"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button
            type="submit"
            form="renomear-spec"
            loading={saving}
            disabled={!trimmed || trimmed === currentTitle}
          >
            Salvar
          </Button>
        </>
      }
    >
      <form
        id="renomear-spec"
        onSubmit={(event) => {
          event.preventDefault();
          if (trimmed && trimmed !== currentTitle) onSave(trimmed);
        }}
      >
        <Field label="Título">
          {({ id, describedBy }) => (
            <Input
              id={id}
              aria-describedby={describedBy}
              value={title}
              maxLength={SPEC_TITLE_MAX_CHARS}
              onChange={(event) => setTitle(event.target.value)}
            />
          )}
        </Field>
      </form>
    </Dialog>
  );
}

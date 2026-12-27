import { useState, useRef } from "react";
import type { ReactElement } from "react";
import { Upload, Download, Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { parseContacts, parseInstagram, clientsCsv, mergeContacts } from "@/lib/lashbase";
import type { ImportContact, Client } from "@/lib/lashbase";

interface ImportProps {
  clients: Array<Client>;
  close: () => void;
  save: (contacts: Array<ImportContact>) => void;
}
export function ClientImport({ clients, close, save }: ImportProps): ReactElement {
  const [text, setText] = useState("");
  const [contacts, setContacts] = useState<Array<ImportContact>>([]);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const preview = mergeContacts(clients, contacts);
  async function readFiles(files: FileList | null): Promise<void> {
    if (files === null) {
      return;
    }
    setWorking(true);
    setError("");
    try {
      const contents = await Promise.all(Array.from(files).map((file) => file.text()));
      const parsed = contents.flatMap((content) => parseInstagram(content));
      setContacts(parsed);
      if (parsed.length === 0) {
        setError(
          "Диалоги не найдены. Выберите JSON-файлы сообщений из папки inbox архива Instagram.",
        );
      }
    } catch {
      setError(
        "Не удалось прочитать JSON. Выберите файлы сообщений Instagram, например message_1.json.",
      );
    } finally {
      setWorking(false);
    }
  }
  function download(): void {
    const url = URL.createObjectURL(
      new Blob([clientsCsv(clients)], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "LashBook-клиентки.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
    >
      <DialogContent className="workspace-dialog import-dialog">
        <DialogTitle>Импорт из Instagram / Excel</DialogTitle>
        <DialogDescription>Клиентки и резервная копия</DialogDescription>
        <div className="import-tools">
          <input
            ref={input}
            type="file"
            accept=".json,application/json"
            multiple
            hidden
            aria-label="Файлы сообщений Instagram"
            onChange={(event) => {
              void readFiles(event.target.files);
            }}
          />
          <Button
            variant="outline"
            disabled={working}
            onClick={() => {
              input.current?.click();
            }}
          >
            <Upload />
            {working ? "Читаем файлы…" : "Загрузить сообщения Instagram (JSON)"}
          </Button>
          <Button variant="outline" onClick={download}>
            <Download />
            Скачать базу в Excel (CSV)
          </Button>
        </div>
        <label className="import-text-label">
          Быстрая вставка из директа / заметок
          <textarea
            rows={5}
            value={text}
            placeholder={
              "Анна Иванова @anna +375 29 123 45 67 — чувствительные глаза\nМария @maria — любит натуральный эффект"
            }
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
        </label>
        <Button
          variant="secondary"
          disabled={text.trim().length === 0 || working}
          onClick={() => {
            const parsed = parseContacts(text);
            setContacts(parsed);
            setError(parsed.length === 0 ? "Не удалось найти клиенток" : "");
          }}
        >
          Разобрать текст
        </Button>
        {error.length > 0 && (
          <p role="alert" className="import-error">
            {error}
          </p>
        )}
        {contacts.length > 0 && (
          <>
            <div className="import-summary">
              Найдено: {contacts.length} · Новых: {preview.added} · Дублей: {preview.duplicates}
            </div>
            <div className="import-preview">
              {contacts.map((contact, index) => (
                <div className="import-contact" key={index}>
                  <input
                    aria-label={`Имя клиентки ${String(index + 1)}`}
                    value={contact.name}
                    onChange={(event) => {
                      setContacts((previous) =>
                        previous.map((item, position) =>
                          position === index ? { ...item, name: event.target.value } : item,
                        ),
                      );
                    }}
                  />
                  <span>
                    {contact.instagram.length > 0
                      ? `@${contact.instagram}`
                      : contact.phone || "Без контакта"}
                    {contact.lastDialogue.length > 0 ? ` · Диалог ${contact.lastDialogue}` : ""}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Исключить из импорта"
                    aria-label={`Исключить ${contact.name}`}
                    onClick={() => {
                      setContacts((previous) =>
                        previous.filter((_, position) => position !== index),
                      );
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
            </div>
            <Button
              disabled={
                preview.added === 0 || contacts.some((contact) => contact.name.trim().length === 0)
              }
              onClick={() => {
                save(contacts);
              }}
            >
              <Check />
              Добавить {preview.added} клиенток
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

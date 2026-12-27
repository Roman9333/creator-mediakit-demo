import { useState } from "react";
import type { ReactElement } from "react";
import { Sparkles, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { freeWindowsText } from "@/lib/lashbase";
import type { Store } from "@/lib/lashbase";
import { generateLocalYana, validProposal } from "@/lib/yana-assistant";
import type { AssistantAnswer } from "@/lib/yana-assistant";
interface Props {
  store: Store;
  now: Date;
  propose: (answer: AssistantAnswer) => void;
}
export function BookingTools({ store, now, propose }: Props): ReactElement {
  const [open, setOpen] = useState(false);
  const [clientId, setClientId] = useState("");
  const [duration, setDuration] = useState(120);
  const [command, setCommand] = useState("");
  const [copied, setCopied] = useState(false);
  const client = store.clients.find((item) => item.id === clientId);
  const text = freeWindowsText(store, client?.duration ?? duration, now, client?.name ?? "");
  const [answer, setAnswer] = useState<AssistantAnswer | null>(null);
  async function copy(value: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <section className="booking-tools">
      <div className="tools-title">
        <div>
          <h3>
            <Sparkles size={18} /> Помощник Яны
          </h3>
          <p>Локально · без ключей и внешнего ИИ · простые команды и напоминания</p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setOpen(true);
            setCopied(false);
          }}
        >
          <Copy />
          Скопировать свободные окошки
        </Button>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (command.trim().length > 0) {
            setCopied(false);
            setAnswer(generateLocalYana(command, store, new Date()));
          }
        }}
        className="assistant-command"
      >
        <input
          aria-label="Команда помощнику Яны"
          placeholder="Запиши Олю на 2D в пятницу"
          value={command}
          maxLength={2000}
          onChange={(event) => {
            setCommand(event.target.value);
            setCopied(false);
            setAnswer(null);
          }}
        />
        <Button type="submit" disabled={command.trim().length === 0}>
          Спросить помощника
        </Button>
      </form>
      <p className="assistant-privacy">
        Команда обрабатывается в вашем браузере, без отправки данных в ИИ-сервисы. Это не
        полноценный ИИ: используйте простые команды. Запись сохраняется только после подтверждения;
        сообщения клиенткам автоматически не отправляются.
      </p>
      {answer !== null && (
        <div className="assistant-answer">
          <p>{answer.text}</p>
          {answer.time.length > 0 && (
            <>
              <p>
                <strong>
                  {answer.date} · {answer.time}
                </strong>{" "}
                · {store.clients.find((item) => item.id === answer.clientId)?.duration} мин.
              </p>
              <Button
                disabled={!validProposal(store, answer, new Date())}
                onClick={() => {
                  propose(answer);
                  setAnswer(null);
                }}
              >
                Проверить и подтвердить запись
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            onClick={() => {
              void copy(answer.text);
            }}
          >
            <Copy />
            {copied ? "Скопировано" : "Скопировать ответ"}
          </Button>
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="lash-dialog">
          <DialogTitle>Свободные окошки</DialogTitle>
          <DialogDescription>
            Готовый текст на ближайшие 7 дней для Instagram и Viber.
          </DialogDescription>
          <div className="modal-form">
            <label>
              Клиентка
              <select
                aria-label="Клиентка для окошек"
                value={clientId}
                onChange={(event) => {
                  setClientId(event.target.value);
                  setCopied(false);
                }}
              >
                <option value="">Без клиентки</option>
                {store.clients.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.duration} мин.
                  </option>
                ))}
              </select>
            </label>
            {client === undefined && (
              <label>
                Длительность
                <select
                  aria-label="Длительность окошка"
                  value={duration}
                  onChange={(event) => {
                    setDuration(Number(event.target.value));
                    setCopied(false);
                  }}
                >
                  {[90, 120, 150, 180].map((value) => (
                    <option key={value} value={value}>
                      {value} мин.
                    </option>
                  ))}
                </select>
              </label>
            )}
            <textarea aria-label="Текст свободных окошек" readOnly value={text} rows={12} />
            <Button
              onClick={() => {
                void copy(text);
              }}
            >
              <Copy />
              {copied ? "Скопировано" : "Скопировать текст"}
            </Button>
            <p>
              Если копирование недоступно, выделите текст вручную. Viber откроется, если установлен
              на устройстве.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { CreatorMediaKit } from "@/components/CreatorMediaKit";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MediaKit Pro · Интерактивный медиакит блогера" },
      {
        name: "description",
        content:
          "Тёмный Bento-медиакит креатора: статистика охватов, кейсы и онлайн-калькулятор стоимости рекламы.",
      },
    ],
  }),
  component: CreatorMediaKit,
});

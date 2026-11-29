import type { EditorialCollectionDetail } from "@gift-list/contracts";
import { describe, expect, it } from "vitest";
import {
  HOME_COLLECTIONS_LIMIT,
  HOME_IDEA_COLLECTIONS,
  HOME_IDEAS_LIMIT,
  HOME_IDEAS_PER_COLLECTION,
  greetingName,
  homeIdeas,
} from "@/ui/home-feed";

function idea(title: string) {
  return {
    id: `i-${title}`,
    title,
    description: null,
    linkUrl: null,
    imageUrl: null,
  };
}

function collection(id: string, titles: string[]): EditorialCollectionDetail {
  return {
    id,
    title: `Подборка ${id}`,
    description: null,
    coverImageUrl: null,
    itemCount: titles.length,
    items: titles.map(idea),
  };
}

describe("идеи главной: новое и понемногу из каждой подборки", () => {
  it("берёт первые идеи каждой из самых новых подборок", function newestFirst() {
    const ideas = homeIdeas([
      collection("c1", ["Термос", "Плед", "Свеча"]),
      collection("c2", ["Наушники", "Книга"]),
      collection("c3", ["Ваза", "Кружка", "Лампа", "Тарелка"]),
    ]);

    expect(ideas.map(function title(item) { return item.title; })).toEqual([
      "Термос",
      "Плед",
      "Наушники",
      "Книга",
      "Ваза",
      "Кружка",
    ]);
    expect(ideas[0]).toEqual({
      id: "i-Термос",
      collectionId: "c1",
      title: "Термос",
      description: null,
      imageUrl: null,
    });
  });

  it("оставляет по две идеи на подборку и не больше шести всего", function limits() {
    const details = [
      collection("c1", ["a1", "a2", "a3"]),
      collection("c2", ["b1", "b2", "b3"]),
      collection("c3", ["c1", "c2", "c3"]),
      collection("c4", ["d1", "d2", "d3"]),
    ];

    const ideas = homeIdeas(details);

    expect(HOME_IDEA_COLLECTIONS).toBe(3);
    expect(HOME_IDEAS_PER_COLLECTION).toBe(2);
    expect(HOME_IDEAS_LIMIT).toBe(6);
    expect(ideas).toHaveLength(6);
    expect(new Set(ideas.map(function id(item) { return item.id; }))).toHaveProperty("size", 6);
    expect(ideas.map(function collectionId(item) { return item.collectionId; })).toEqual([
      "c1",
      "c1",
      "c2",
      "c2",
      "c3",
      "c3",
    ]);
  });

  it("пустые подборки и пустой ответ дают пустую ленту", function empty() {
    expect(homeIdeas([])).toEqual([]);
    expect(homeIdeas([collection("c1", []), collection("c2", [])])).toEqual([]);
  });

  it("превью подборок ограничено шестью карточками", function previewLimit() {
    expect(HOME_COLLECTIONS_LIMIT).toBe(6);
  });
});

describe("приветствие", () => {
  it("здоровается по первому слову имени", function firstName() {
    expect(greetingName("Мария Петрова")).toBe("Мария");
    expect(greetingName("  Аня ")).toBe("Аня");
    expect(greetingName("Аня")).toBe("Аня");
  });

  it("сохраняет эмодзи и не выдумывает имя из пустой строки", function emojiAndEmpty() {
    expect(greetingName("🌙 Луна")).toBe("🌙");
    expect(greetingName("   ")).toBe("");
  });
});

import type { Deck, Slide, SlideContent } from "@slides/shared";
import { useReducer } from "react";

export type EditorState = { deck: Deck; selectedId: string | null; checked: string[]; dirty: boolean };

type Action =
  | { type: "select"; id: string }
  | { type: "rename"; title: string }
  | { type: "content"; id: string; content: SlideContent }
  | { type: "notes"; id: string; notes: string }
  | { type: "add" }
  | { type: "remove"; id: string }
  | { type: "move"; from: number; to: number }
  | { type: "toggle"; id: string }
  | { type: "saved"; deck: Deck };

const renumber = (slides: Slide[]) => slides.map((s, i) => ({ ...s, order: i }));
const newId = () => `slide_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-3)}`;

function reducer(state: EditorState, a: Action): EditorState {
  const { deck } = state;
  switch (a.type) {
    case "select":
      return { ...state, selectedId: a.id };
    case "rename":
      return { ...state, deck: { ...deck, title: a.title }, dirty: true };
    case "content":
      return {
        ...state,
        dirty: true,
        deck: { ...deck, slides: deck.slides.map((s) => (s.id === a.id ? { ...s, content: a.content } : s)) },
      };
    case "notes":
      return {
        ...state,
        dirty: true,
        deck: { ...deck, slides: deck.slides.map((s) => (s.id === a.id ? { ...s, notes: a.notes } : s)) },
      };
    case "add": {
      const at = Math.max(0, deck.slides.findIndex((s) => s.id === state.selectedId)) + 1;
      const slide: Slide = {
        id: newId(),
        deckId: deck.id,
        order: at,
        content: { type: "CONTENT", title: "Slide mới", bullets: [] },
        notes: "",
      };
      const slides = renumber([...deck.slides.slice(0, at), slide, ...deck.slides.slice(at)]);
      return { ...state, deck: { ...deck, slides }, selectedId: slide.id, dirty: true };
    }
    case "remove": {
      const i = deck.slides.findIndex((s) => s.id === a.id);
      const slides = renumber(deck.slides.filter((s) => s.id !== a.id));
      const selectedId = state.selectedId === a.id ? (slides[Math.min(i, slides.length - 1)]?.id ?? null) : state.selectedId;
      return { ...state, deck: { ...deck, slides }, selectedId, checked: state.checked.filter((id) => id !== a.id), dirty: true };
    }
    case "move": {
      if (a.to < 0 || a.to >= deck.slides.length || a.from === a.to) return state;
      const slides = [...deck.slides];
      const [moved] = slides.splice(a.from, 1);
      if (!moved) return state;
      slides.splice(a.to, 0, moved);
      return { ...state, deck: { ...deck, slides: renumber(slides) }, dirty: true };
    }
    case "toggle":
      return {
        ...state,
        checked: state.checked.includes(a.id) ? state.checked.filter((id) => id !== a.id) : [...state.checked, a.id],
      };
    case "saved":
      return { ...state, deck: a.deck, dirty: false };
  }
}

export function useDeckEditor(initial: Deck) {
  const [state, dispatch] = useReducer(reducer, initial, (deck): EditorState => ({
    deck,
    selectedId: deck.slides[0]?.id ?? null,
    checked: [],
    dirty: false,
  }));
  const selected = state.deck.slides.find((s) => s.id === state.selectedId) ?? null;
  return { state, selected, dispatch };
}

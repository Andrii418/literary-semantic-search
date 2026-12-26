import type { Language } from "./engine/types";

const pl = {
  title: "Quilldex – wyszukiwarka cytatów po sensie",
  headline: "Znajdź cytat po sensie, nie po słowach",
  lead: "Opisz myśl po swojemu. Quilldex przejrzy {passages} fragmentów z {works} utworów i pokaże prawdziwe cytaty ze źródłem.",
  language: "Język",
  look: "Zmień jasny lub ciemny wygląd",
  modes: { search: "Znajdź cytat", check: "Sprawdź cytat", essay: "Dobierz cytaty" },
  examples: "Przykłady",
  clear: "Wyczyść pole",
  searchLabel: "Opisz myśl własnymi słowami",
  searchHint: "np. samotność wśród tłumu ludzi",
  searchButton: "Szukaj",
  firstTime: "Pierwsze wyszukiwanie pobierze {size}\u00a0MB. Potem pliki zostają w przeglądarce.",
  exampleShown: "Przykład",
  results: "Najbliższe fragmenty",
  time: "Przeszukane fragmenty: {passages} w {time}\u00a0s",
  similarTo: "Podobne do fragmentu z utworu „{title}”",
  back: "Wróć do wyników",
  more: "Pokaż więcej",
  none: "Żaden fragment nie pasuje do wybranych filtrów. Usuń jeden z nich i spróbuj ponownie.",
  checkLabel: "Wklej cytat, który chcesz sprawdzić",
  checkHint: "np. Litwo! Ojczyzno moja! Ty jesteś jak zdrowie",
  checkButton: "Sprawdź",
  checkNote: "Przydaje się, gdy cytat pochodzi z internetu albo od czatbota.",
  checkExamples: [
    "Litwo! Ojczyzno moja! Ty jesteś jak zdrowie",
    "Mierz siły na zamiary, a nie zamiary podług sił",
    "Miej serce i patrzaj w serce, a dojdziesz do prawdy",
    "Kochać to patrzeć razem w tym samym kierunku",
  ],
  verdicts: {
    exact: "Ten cytat jest w książce słowo w słowo",
    close: "Ten cytat jest w książce, ale brzmi inaczej",
    partial: "Tylko część tego cytatu jest w książce",
    missing: "Tego cytatu nie ma w tej bibliotece",
  },
  verdictNotes: {
    exact: "Zgadza się każde słowo.",
    close: "Zgodność: {likeness}%. Podkreślone słowa różnią się od oryginału.",
    partial: "Najdłuższy zgodny ciąg słów: {chain}. Podkreślona reszta nie pochodzi z tego miejsca.",
    missing:
      "Nie znaleziono go w żadnym z {works} utworów. Może pochodzić z książki, której tu nie ma, albo być zmyślony.",
  },
  yourVersion: "Twoja wersja",
  bookVersion: "Tak jest w książce",
  nearest: "Najbliższe w znaczeniu",
  essayLabel: "Wklej akapit swojej pracy",
  essayHint: "Quilldex znajdzie cytaty, które pasują do jego treści.",
  essayButton: "Dobierz cytaty",
  essayNote: "Każdy cytat pochodzi z innego utworu. Program nie pisze pracy za Ciebie.",
  essayResults: "Cytaty pasujące do akapitu",
  essayMotifs: "Motywy w akapicie",
  essayExamples: [
    [
      "Nieszczęśliwa miłość",
      "Nieszczęśliwa miłość potrafi zniszczyć człowieka. Zakochany traci rozsądek i nie widzi sensu życia bez ukochanej.",
    ],
    [
      "Dom rodzinny",
      "Wspomnienia z dzieciństwa dają człowiekowi poczucie bezpieczeństwa. Im dalej jest od domu, tym piękniejszy mu się wydaje.",
    ],
    [
      "Pieniądze",
      "Pieniądze zmieniają ludzi. Bogactwo daje władzę, ale nie daje szczęścia i często niszczy przyjaźń oraz rodzinę.",
    ],
    [
      "Ojczyzna",
      "Bohater romantyczny poświęca szczęście osobiste dla ojczyzny. Wie, że może zginąć samotnie i niezrozumiany.",
    ],
  ],
  filters: "Filtry",
  school: "Tylko lektury szkolne",
  author: "Autor",
  work: "Utwór",
  epoch: "Epoka",
  motif: "Motyw",
  any: "Dowolny",
  anyEpoch: "Dowolna",
  clearFilters: "Wyczyść filtry",
  remove: "Usuń filtr: {name}",
  noOptions: "Brak pasujących pozycji",
  motifs: "Motywy:",
  copy: "Kopiuj z przypisem",
  copied: "Skopiowano",
  copyFailed: "Nie udało się skopiować",
  similar: "Podobne fragmenty",
  around: "Pokaż kontekst",
  hideAround: "Ukryj kontekst",
  open: "Otwórz książkę w serwisie Wolne Lektury",
  translate: "",
  loading: "Pobieranie modelu i indeksu",
  loaded: "{loaded} z {total}\u00a0MB.",
  loadingNote: "Tylko za pierwszym razem, potem pliki zostają w przeglądarce.",
  preparing: "Uruchamianie modelu",
  searching: "Szukam",
  failed: "Nie udało się pobrać plików. Sprawdź połączenie z internetem i spróbuj ponownie.",
  retry: "Spróbuj ponownie",
  private: "Wpisany tekst nie opuszcza Twojego urządzenia.",
  aboutTitle: "Jak to działa",
  about: [
    [
      "Model czyta sens",
      "Mała sieć neuronowa zamienia opis i każdy fragment książki na 384 liczby. Teksty o podobnym znaczeniu dostają podobne liczby, nawet gdy nie mają wspólnego słowa.",
    ],
    [
      "Uczył się od redaktorów",
      "Gotowy polski model został dotrenowany na motywach, przypisach i streszczeniach z Wolnych Lektur, żeby lepiej rozumiał dawną polszczyznę i wiersze.",
    ],
    [
      "Liczy na Twoim urządzeniu",
      "Model i skompresowany indeks mają razem {size}\u00a0MB i działają w przeglądarce. Nie ma serwera, który czyta pytania.",
    ],
  ],
  skillsTitle: "Co potrafi, a czego nie",
  skills: [
    {
      title: "Radzi sobie",
      items: [
        "Myśli, uczucia i motywy opisane własnymi słowami.",
        "Cytaty zapamiętane niedokładnie. W teście rozpoznał {found} z {count} zniekształconych.",
        "Cytaty spoza biblioteki. W teście odrzucił {refused} z {strangers}.",
      ],
    },
    {
      title: "Nie radzi sobie",
      items: [
        "Opis jednej konkretnej sceny. Właściwy fragment trafia do pierwszej dziesiątki w {scenes}% prób.",
        "Książki, których tu nie ma, na przykład „Ferdydurke” albo „Dżuma”.",
        "Pytania. Pokazuje fragmenty, ale nie odpowiada i nie pisze tekstów.",
      ],
    },
  ],
  source: "Utwory oparte na książkach pochodzących z serwisu",
  licences: "Teksty należą do domeny publicznej albo są na licencji podanej przy fragmencie.",
  code: "Kod źródłowy",
};

type Dictionary = typeof pl;

const en: Dictionary = {
  title: "Quilldex – find quotes by meaning",
  headline: "Find a quote by its meaning, not its words",
  lead: "Describe a thought your way. Quilldex goes through {passages} passages from {works} Polish literary works and shows real quotes with their source.",
  language: "Language",
  look: "Switch between light and dark",
  modes: { search: "Find a quote", check: "Check a quote", essay: "Pick quotes" },
  examples: "Examples",
  clear: "Clear the field",
  searchLabel: "Describe a thought in your own words",
  searchHint: "e.g. loneliness in a crowd",
  searchButton: "Search",
  firstTime: "The first search downloads {size}\u00a0MB. After that the files stay in your browser.",
  exampleShown: "Example",
  results: "Closest passages",
  time: "Passages searched: {passages} in {time}\u00a0s",
  similarTo: "Similar to the passage from “{title}”",
  back: "Back to the results",
  more: "Show more",
  none: "No passage matches these filters. Remove one of them and try again.",
  checkLabel: "Paste the quote you want to check",
  checkHint: "e.g. Litwo! Ojczyzno moja! Ty jesteś jak zdrowie",
  checkButton: "Check",
  checkNote: "Handy when a Polish quote comes from the internet or a chatbot.",
  checkExamples: pl.checkExamples,
  verdicts: {
    exact: "This quote is in the book word for word",
    close: "This quote is in the book, but it reads differently",
    partial: "Only a part of this quote is in the book",
    missing: "This quote is not in this library",
  },
  verdictNotes: {
    exact: "Every word matches.",
    close: "Match: {likeness}%. The underlined words differ from the original.",
    partial: "Longest run of matching words: {chain}. The underlined rest does not come from this place.",
    missing:
      "It was not found in any of the {works} works. It may come from a book that is not here, or it may be made up.",
  },
  yourVersion: "Your version",
  bookVersion: "In the book",
  nearest: "Closest in meaning",
  essayLabel: "Paste a paragraph of your essay",
  essayHint: "Quilldex will find quotes that fit what it says.",
  essayButton: "Pick quotes",
  essayNote: "Each quote comes from a different work. The app does not write the essay for you.",
  essayResults: "Quotes that fit the paragraph",
  essayMotifs: "Motifs in the paragraph",
  essayExamples: [
    [
      "Unhappy love",
      "Unhappy love can destroy a person. Someone in love loses all reason and sees no point in living without the beloved.",
    ],
    [
      "Family home",
      "The memory of childhood makes a person feel safe. The further we are from the family home, the more beautiful it seems.",
    ],
    [
      "Money",
      "Money can change a person. Wealth brings power, but it does not bring happiness and it often destroys a family.",
    ],
    [
      "Homeland",
      "Patriotism means sacrifice. People who love their country are ready to give up their happiness and even their life.",
    ],
  ],
  filters: "Filters",
  school: "School readings only",
  author: "Author",
  work: "Work",
  epoch: "Period",
  motif: "Motif",
  any: "Any",
  anyEpoch: "Any",
  clearFilters: "Clear filters",
  remove: "Remove the filter: {name}",
  noOptions: "Nothing matches",
  motifs: "Motifs:",
  copy: "Copy with citation",
  copied: "Copied",
  copyFailed: "Could not copy",
  similar: "Similar passages",
  around: "Show context",
  hideAround: "Hide context",
  open: "Open the book at Wolne Lektury",
  translate: "Translate",
  loading: "Downloading the model and index",
  loaded: "{loaded} of {total}\u00a0MB.",
  loadingNote: "Only the first time, then the files stay in your browser.",
  preparing: "Starting the model",
  searching: "Searching",
  failed: "The files could not be downloaded. Check your internet connection and try again.",
  retry: "Try again",
  private: "What you type never leaves your device.",
  aboutTitle: "How it works",
  about: [
    [
      "The model reads meaning",
      "A small neural network turns your description and every passage into 384 numbers. Texts with similar meaning get similar numbers, even without a single word in common.",
    ],
    [
      "It learned from editors",
      "A ready Polish model was fine-tuned on motifs, footnotes and summaries from Wolne Lektury, so it copes better with old Polish and verse.",
    ],
    [
      "It runs on your device",
      "The model and the compressed index take {size}\u00a0MB together and work in the browser. There is no server that reads your questions.",
    ],
  ],
  skillsTitle: "What it can and cannot do",
  skills: [
    {
      title: "Does well",
      items: [
        "Thoughts, feelings and motifs described in your own words.",
        "Quotes remembered with mistakes. In a test it recognised {found} of {count} distorted ones.",
        "Quotes from outside the library. In a test it refused {refused} of {strangers}.",
      ],
    },
    {
      title: "Does poorly",
      items: [
        "One particular scene. The right passage makes the top ten in {scenes}% of tries.",
        "Books that are not here, such as “Ferdydurke” or “The Plague”.",
        "Questions. It shows passages, but does not answer or write texts.",
      ],
    },
  ],
  source: "Works based on books from",
  licences: "The texts are in the public domain or under the licence given next to the passage.",
  code: "Source code",
};

export const texts: Record<Language, Dictionary> = { pl, en };

const epochs: Record<string, string> = {
  Starożytność: "Antiquity",
  Średniowiecze: "Middle Ages",
  Renesans: "Renaissance",
  Barok: "Baroque",
  Oświecenie: "Enlightenment",
  Romantyzm: "Romanticism",
  Pozytywizm: "Positivism",
  Modernizm: "Modernism",
  "Dwudziestolecie międzywojenne": "Interwar period",
  Współczesność: "Contemporary",
};

const licences: Record<string, { en: string; address?: string }> = {
  "domena publiczna": { en: "public domain" },
  "Licencja Wolnej Sztuki 1.3": { en: "Free Art License 1.3", address: "https://artlibre.org/licence/lal/en/" },
  "CC BY-SA 3.0": { en: "CC BY-SA 3.0", address: "https://creativecommons.org/licenses/by-sa/3.0/" },
  "CC BY-SA 4.0": { en: "CC BY-SA 4.0", address: "https://creativecommons.org/licenses/by-sa/4.0/" },
};

export function licenceOf(name: string, language: Language): { name: string; address?: string } {
  const licence = licences[name];
  return { name: language === "pl" ? name : (licence?.en ?? name), address: licence?.address };
}

export const epochNames = Object.keys(epochs);

export function epochName(name: string, language: Language): string {
  return language === "pl" ? name : name.split(", ").map((part) => epochs[part] ?? part).join(", ");
}

export function filled(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}

export function grouped(value: number, language: Language): string {
  return value.toLocaleString(language === "pl" ? "pl-PL" : "en-GB").replace(/\s/g, "\u00a0");
}

export function seconds(time: number, language: Language): string {
  return (Math.max(10, time) / 1000).toLocaleString(language === "pl" ? "pl-PL" : "en-GB", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}

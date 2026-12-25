import type {ImageMetadata} from "astro";

/**
 * Bilder werden automatisch aus src/assets/img/<bereich>/ geladen und beim Build
 * optimiert (WebP, passende Größen).
 * Neues Bild hinzufügen: einfach in den passenden Ordner legen.
 * Reihenfolge = Dateiname (z. B. "01-...", "02-..."), Alt-Text = Dateiname ohne Nummer.
 */
const files = import.meta.glob<{ default: ImageMetadata }>(
    "/src/assets/img/*/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG}",
    {eager: true},
);

export type Bild = { src: ImageMetadata; caption: string; file: string };

/** Wörter, die in Bildtiteln klein bleiben (Dateinamen kennen keine Großschreibung) */
const KLEIN = new Set(["vor", "vorher", "nachher", "fertig", "sauber", "planiert", "roden", "verlegen", "verputzt", "gespachtelt", "gedübelt"]);

const toCaption = (file: string) =>
    file.replace(/\.[^.]+$/, "").replace(/^\d+-/, "").replace(/-/g, " ")
        .replace(/ae/g, "ä").replace(/oe/g, "ö").replace(/(?<![aeq])ue/g, "ü")
        .replace("grossformat", "großformat")
        .replace(" arbeiten", "arbeiten").replace("wdvs", "WDVS")
        .split(" ").map((w, i) => (i && KLEIN.has(w) ? w : w[0].toUpperCase() + w.slice(1))).join(" ");

const loadImages = (folder: string): Bild[] =>
    Object.entries(files)
        .filter(([p]) => p.split("/").at(-2) === folder)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([p, mod]) => {
            const file = p.split("/").at(-1)!;
            return {src: mod.default, caption: toCaption(file), file};
        });

/** Titelbild: per Dateiname wählbar, sonst das letzte Bild (meist "nachher"). */
const pickCover = (bilder: Bild[], file?: string) =>
    bilder.find((b) => b.file === file) ?? bilder.at(-1);

/** Reihenfolge = Bauablauf. Die Haus-Szene (haus.astro) baut Schritt für Schritt darauf auf. */
const raw = [
    {
        id: "erdarbeiten",
        label: "Erdarbeiten",
        /** Vorschaubilder im Leistungsabschnitt (Nummer am Dateianfang) */
        vorschau: ["05", "02", "03"],
        title: "Bagger- & Erdarbeiten",
        kurz: "Erdaushub, Ausschachtungen, Fundamentvorbereitung",
        cover: "05-bagger-arbeiten.jpg",
        text:
            "Als Fachbetrieb aus Leipzig übernehmen wir sämtliche Bagger- und Erdarbeiten für Ihr Bauvorhaben – von der ersten Ausschachtung bis zur fertig vorbereiteten Gründung. Mit moderner Technik und viel Erfahrung arbeiten wir zuverlässig, sauber und präzise.",
        leistungen: [
            "Baggerarbeiten und Erdaushub",
            "Ausschachtungen für Keller, Bodenplatten und Fundamente",
            "Fundamentvorbereitung und -planung",
            "Suchschachtungen für Leitungen, Kabel und Anschlüsse",
            "Herstellen von Sauberkeitsschichten",
            "Gelände vorbereiten und Erdbewegungen",
        ],
        footer:
            "Ob Neubau, Anbau oder Sanierung – wir schaffen die solide Grundlage für Ihr Projekt.",
    },
    {
        id: "innenausbau",
        label: "Innenausbau",
        /** Vorschaubilder im Leistungsabschnitt (Nummer am Dateianfang) */
        vorschau: ["06", "13", "03"],
        title: "Innenausbau",
        kurz: "Maurer-, Trockenbau-, Maler- und Fliesenarbeiten",
        cover: "13-bad-fliesen-fertig.jpg",
        text:
            "Auch im Inneren sind wir Ihr Partner: Wir übernehmen den kompletten Innenausbau – vom Mauerwerk über Trockenbau bis zu fertig gestrichenen Wänden und verlegten Böden.",
        leistungen: [
            "Maurerarbeiten",
            "Trockenbau – Wände, Decken und Verkleidungen",
            "Spachtel- und Malerarbeiten",
            "Boden- und Fliesenarbeiten",
        ],
        footer: "Sauber ausgeführt, termintreu und mit persönlicher Beratung.",
    },
    {
        id: "fassade",
        label: "Fassade",
        /** Vorschaubilder im Leistungsabschnitt (Nummer am Dateianfang) */
        vorschau: ["07", "05", "09"],
        title: "Fassade & WDVS",
        kurz: "Wärmedämmung, Außenputz und Fassadenanstrich",
        cover: "07-sanierung-nachher.jpg",
        text:
            "Eine gut gedämmte Fassade spart Energie und schützt Ihr Gebäude. Wir stellen Wärmedämmverbundsysteme (WDVS) her und sorgen inklusive Putz und Anstrich für ein rundum fertiges Ergebnis.",
        leistungen: [
            "Herstellen von Wärmedämmverbundsystemen (WDVS)",
            "Außenputz",
            "Fassadenanstrich",
        ],
        footer: "Für Neubau und Sanierung – energieeffizient und optisch ansprechend.",
    },
    {
        id: "aussenanlagen",
        label: "Außenanlagen",
        /** Vorschaubilder im Leistungsabschnitt (Nummer am Dateianfang) */
        vorschau: ["05", "06", "02"],
        title: "Außenanlagen & Pflasterarbeiten",
        kurz: "Einfahrten, Terrassen, Wege und Plätze",
        cover: "05-pflaster-arbeiten.jpg",
        text:
            "Wir gestalten Ihre Außenanlagen funktional und langlebig. Vom Unterbau bis zum fertigen Belag erhalten Sie alles aus einer Hand.",
        leistungen: [
            "Pflasterarbeiten für Einfahrten, Terrassen, Wege und Plätze",
            "Herstellen von Tragschichten und Unterbau",
            "Abrissarbeiten von kleineren Bauwerken und Anlagen",
        ],
        footer:
            "Ob Privatkunde oder Gewerbe – wir unterstützen Sie bei der Umsetzung Ihrer Vorhaben und sorgen für saubere, langlebige Ergebnisse.",
    },
    {
        id: "gruenpflege",
        label: "Grünpflege",
        /** Vorschaubilder im Leistungsabschnitt (Nummer am Dateianfang) */
        vorschau: ["02", "01"],
        title: "Unkraut\u00ADbeseitigung & Solarparkpflege",
        kurz: "Unkrautbeseitigung, Solarparks, Grasmähen",
        cover: "02-boeschungsmaeher.jpg",
        text:
            "Neben Bau- und Ausbauarbeiten sind wir auch Ihr Partner für die professionelle Pflege von Flächen und Außenanlagen. Wir sorgen für Ordnung, Sauberkeit und Nachhaltigkeit – im privaten Garten ebenso wie auf großflächigen Anlagen.",
        leistungen: [
            "Unkrautbeseitigung auf Wegen, Plätzen und Grünflächen",
            "Pflege von Solarparks für maximale Effizienz und ein gepflegtes Erscheinungsbild",
            "Grasmähen & Flächenpflege – auch auf weitläufigen Grundstücken",
        ],
        footer:
            "Mit Zuverlässigkeit, Erfahrung und flexibler Terminplanung setzen wir Ihre Wünsche schnell und sorgfältig um.",
    },
];

export const sections = raw.map((s) => {
    const bilder = loadImages(s.id);
    const vorschau = s.vorschau
        .map((nr) => bilder.find((b) => b.file.startsWith(`${nr}-`)))
        .filter((b): b is Bild => Boolean(b));
    return {...s, bilder, vorschau, coverImg: pickCover(bilder, s.cover)};
});

export const EINSATZGEBIET = "Leipzig, Halle, Schkeuditz & Umgebung (bis 200 km)";

/**
 * Der Bagger im Hero. Zwei-Gelenk-Kinematik für Ausleger und Stiel, verformbares Gelände
 * als Höhenprofil und lose Erde als Partikel. Läuft nur, solange der Hero sichtbar ist.
 *
 * Koordinaten der Maschine: x nach vorn, y nach unten, Boden = 0 (im SVG gespiegelt).
 */
type Punkt = { x: number; y: number };
type Krume = Punkt & { vx: number; vy: number; r: number; el: SVGCircleElement };

const DREHPUNKT: Punkt = {x: 62, y: -112};
const AUSLEGER = 270;
const STIEL = 190;
const ZAHN: Punkt = {x: 92, y: 42}; // Löffelspitze relativ zum Löffelgelenk
const RASTER = 7; // px je Geländepunkt
const GRAD = 180 / Math.PI;

const klemme = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const drehe = (p: Punkt, w: number): Punkt => ({
    x: p.x * Math.cos(w) - p.y * Math.sin(w),
    y: p.x * Math.sin(w) + p.y * Math.cos(w),
});
const plus = (a: Punkt, b: Punkt): Punkt => ({x: a.x + b.x, y: a.y + b.y});

/** Automatik: Löffelgelenk (x, y), Löffelwinkel, Dauer in s */
const ABLAUF: [number, number, number, number][] = [
    [400, -150, -5, 1.1],
    [370, -62, 5, .8],
    [285, -20, 50, 1.2],
    [270, -190, 85, 1.1],
    [420, -230, 80, 1.1],
    [430, -210, -35, 1.1],
];

export function startBagger(svg: SVGSVGElement) {
    const q = <T extends SVGElement>(s: string) => svg.querySelector<T>(s)!;
    const el = {
        maschine: q("[data-maschine]"), aufbau: q("[data-aufbau]"), ausleger: q("[data-ausleger]"),
        stiel: q("[data-stiel]"), loeffel: q("[data-loeffel]"), ladung: q("[data-ladung]"),
        schrift: q("[data-schrift]"), boden: q("[data-boden]"), kante: q("[data-kante]"), tief: q("[data-tief]"),
        steine: q("[data-steine]"), krumen: q("[data-krumen]"), sonne: q("[data-sonne]"),
    };
    // Maschine ist gespiegelt, der Schriftzug muss zurückgespiegelt werden
    el.schrift.setAttribute("transform", "translate(203 -21) rotate(24) scale(-1 1)");

    const hero = svg.parentElement!;
    const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;

    let breite = 0, hoehe = 0, bodenY = 0, bx = 0, s = 1;
    let gelaende = new Float32Array(0), ruhe = new Float32Array(0); // Höhe über bodenY in px
    let krumen: Krume[] = [];
    let ladung = 0, winkel = .1;
    let gelenk: Punkt = {x: 380, y: -190};
    let zeiger: Punkt | null = null, kippenBis = 0, zielX: number | null = null;
    let phase = 0, phasenzeit = 0;

    const aufbauen = () => {
        const b = svg.clientWidth, h = svg.clientHeight;
        if (!b || !h || (b === breite && h === hoehe)) return;
        breite = b;
        hoehe = h;
        svg.setAttribute("viewBox", `0 0 ${b} ${h}`);
        const mobil = b < 768;
        s = mobil ? klemme(b / 620, .56, .95) : klemme(Math.min(b / 1420, h / 800), .7, 1.35);
        bodenY = h - (mobil ? 92 : klemme(h * .17, 110, 180));
        bx = mobil ? b - 146 * s : b * .8;

        const n = Math.ceil(b / RASTER) + 2;
        ruhe = Float32Array.from({length: n}, (_, i) => {
            const x = i * RASTER;
            const frei = klemme((Math.abs(x - bx) - 190 * s) / 90, 0, 1); // unter den Ketten eben
            return frei * (Math.sin(x * .011) * 7 + Math.sin(x * .037 + 2) * 3);
        });
        gelaende = ruhe.slice();

        el.sonne.setAttribute("cx", String(bx - 40 * s));
        el.sonne.setAttribute("cy", String(bodenY - 190 * s));
        el.sonne.setAttribute("r", String(300 * s));
        const t = bodenY + (h - bodenY) * .62;
        el.tief.setAttribute("d", `M0 ${t - 2}H${b}V${h}H0Z`);
        el.steine.innerHTML = Array.from({length: Math.round(b / 46)}, (_, i) => {
            const zufall = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
            const x = (i + zufall) * 46, y = t + (zufall * 7919) % 1 * (h - t);
            return `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${5 + (i * 7) % 9}" ry="${3 + (i * 5) % 5}"/>`;
        }).join("");
        krumen.forEach((k) => k.el.remove());
        krumen = [];
    };

    const zuSeite = (p: Punkt): Punkt => ({x: bx - p.x * s, y: bodenY + p.y * s});
    const bodenBei = (x: number) => bodenY - (gelaende[klemme(Math.round(x / RASTER), 0, gelaende.length - 1)] ?? 0);

    const werfen = (p: Punkt, wucht: number) => {
        if (krumen.length > 70) return;
        const r = (2.5 + Math.random() * 5) * s;
        const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        c.setAttribute("r", r.toFixed(1));
        el.krumen.append(c);
        krumen.push({
            x: p.x + (Math.random() - .5) * 34 * s, y: p.y, r, el: c,
            vx: (Math.random() - .5) * wucht, vy: -Math.random() * wucht,
        });
    };

    /** Stellt alle Glieder und liefert die Löffelspitze in Seitenkoordinaten. */
    const stellen = (): Punkt => {
        const dx = gelenk.x - DREHPUNKT.x, dy = gelenk.y - DREHPUNKT.y;
        const roh = Math.hypot(dx, dy);
        const d = klemme(roh, 110, AUSLEGER + STIEL - 4);
        const richtung = Math.atan2(dy, dx);
        const a = richtung - Math.acos((AUSLEGER ** 2 + d * d - STIEL ** 2) / (2 * AUSLEGER * d));
        const ellbogen = plus(DREHPUNKT, drehe({x: AUSLEGER, y: 0}, a));
        const hand = {x: DREHPUNKT.x + dx * d / roh, y: DREHPUNKT.y + dy * d / roh};
        const b = Math.atan2(hand.y - ellbogen.y, hand.x - ellbogen.x);
        // Löffel hängt senkrecht (90°) plus Einkippen, unabhängig vom Stiel
        const c = Math.PI / 2 + winkel;

        const setze = (g: SVGElement, p: Punkt, w: number) =>
            g.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${(w * GRAD).toFixed(2)})`);
        setze(el.ausleger, DREHPUNKT, a);
        setze(el.stiel, ellbogen, b);
        setze(el.loeffel, hand, c);
        el.ladung.setAttribute("transform", `translate(45 24) scale(${klemme(ladung, 0, 1).toFixed(2)}) translate(-45 -24)`);

        const zylinder = (name: string, von: Punkt, bis: Punkt) => {
            const m = {x: von.x + (bis.x - von.x) * .55, y: von.y + (bis.y - von.y) * .55};
            const f = (p: Punkt) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
            q(`[data-zyl=${name}]`).setAttribute("d", `M${f(von)}L${f(m)}`);
            q(`[data-stange=${name}]`).setAttribute("d", `M${f(m)}L${f(bis)}`);
        };
        zylinder("ausleger", {x: 74, y: -86}, plus(DREHPUNKT, drehe({x: 130, y: -34}, a)));
        zylinder("stiel", plus(DREHPUNKT, drehe({x: 120, y: -74}, a)), plus(ellbogen, drehe({x: -40, y: -6}, b)));
        return zuSeite(plus(hand, drehe(ZAHN, c)));
    };

    const zeichneBoden = () => {
        let d = "";
        for (let i = 0; i < gelaende.length; i++) d += `${i ? "L" : "M"}${i * RASTER} ${(bodenY - gelaende[i]).toFixed(1)}`;
        el.kante.setAttribute("d", d);
        el.boden.setAttribute("d", `${d}V${bodenY + (hoehe - bodenY) * .62}H0Z`);
    };

    const graben = (zahn: Punkt) => {
        const mitte = zahn.x / RASTER, weite = 26 * s / RASTER, tiefste = -62 * s;
        let weg = 0;
        for (let i = Math.max(0, Math.floor(mitte - weite)); i <= Math.min(gelaende.length - 1, mitte + weite); i++) {
            const mulde = Math.max(tiefste, bodenY - zahn.y + ((i - mitte) / weite) ** 2 * 26 * s);
            if (gelaende[i] > mulde) {
                weg += gelaende[i] - mulde;
                gelaende[i] = mulde;
            }
        }
        if (weg > .5) {
            ladung = Math.min(1, ladung + weg / (170 * s));
            if (Math.random() < .5) werfen({x: zahn.x, y: zahn.y - 8}, 130);
        }
    };

    const schritt = (dt: number, zeit: number) => {
        let ziel: Punkt, zielWinkel: number, tempo: number;
        if (zeiger) {
            const l = {x: (bx - zeiger.x) / s, y: (zeiger.y - bodenY) / s};
            ziel = {x: klemme(l.x, 235, 500), y: klemme(l.y - 70, -390, -34)};
            zielWinkel = zeit < kippenBis ? -.65 : ladung > .25 ? klemme((-ziel.y - 60) / 90, .2, 1.45) : .15;
            tempo = 7;
        } else {
            const [x, y, w, dauer] = ABLAUF[phase];
            const versatz = zielX === null ? 0 : klemme(zielX, 270, 440) - 330;
            ziel = {x: klemme(x + (phase < 4 ? versatz : 0), 240, 480), y};
            zielWinkel = w / GRAD;
            tempo = 4.2;
            phasenzeit += dt;
            if (phasenzeit > dauer) {
                phasenzeit = 0;
                phase = (phase + 1) % ABLAUF.length;
                if (!phase) zielX = null;
            }
        }
        const k = 1 - Math.exp(-dt * tempo);
        gelenk.x += (ziel.x - gelenk.x) * k;
        gelenk.y += (ziel.y - gelenk.y) * k;
        winkel += (zielWinkel - winkel) * k * 1.2;

        const zahn = stellen();
        if (winkel < -.25 && ladung > 0) {
            ladung = Math.max(0, ladung - dt * 1.5);
            werfen(zahn, 40);
            werfen(zahn, 40);
        } else if (ladung < 1 && zahn.y > bodenBei(zahn.x)) graben(zahn);

        krumen = krumen.filter((p) => {
            p.vy += 1500 * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.y >= bodenBei(p.x)) {
                const i = Math.round(p.x / RASTER);
                for (let j = -4; j <= 4; j++) if (gelaende[i + j] !== undefined) gelaende[i + j] += p.r * .34 * (1 - Math.abs(j) / 5);
                p.el.remove();
                return false;
            }
            p.el.setAttribute("cx", p.x.toFixed(1));
            p.el.setAttribute("cy", p.y.toFixed(1));
            return true;
        });

        // Böschungen rutschen nach, langfristig ebnet sich das Gelände wieder ein
        const max = RASTER * .85;
        for (let i = 1; i < gelaende.length; i++) {
            const u = gelaende[i] - gelaende[i - 1];
            if (Math.abs(u) > max) {
                const r = (Math.abs(u) - max) * .25 * Math.sign(u);
                gelaende[i] -= r;
                gelaende[i - 1] += r;
            }
            gelaende[i] += (ruhe[i] - gelaende[i]) * dt * .07;
        }
        zeichneBoden();
        el.aufbau.setAttribute("transform", `translate(0 ${(Math.sin(zeit * .04) * .7).toFixed(2)})`);
    };

    const standbild = () => {
        aufbauen();
        el.maschine.setAttribute("transform", `translate(${bx} ${bodenY}) scale(${-s} ${s})`);
        stellen();
        zeichneBoden();
    };
    standbild();
    new ResizeObserver(standbild).observe(svg);
    if (ruhig) return;

    const ort = (e: PointerEvent): Punkt => {
        const r = svg.getBoundingClientRect();
        return {x: e.clientX - r.left, y: e.clientY - r.top};
    };
    hero.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse") return;
        const p = ort(e);
        // Nur im Arbeitsbereich folgen, über dem Text läuft die Automatik weiter
        zeiger = p.x > bx - 640 * s && p.y > bodenY - 460 * s ? p : null;
    });
    hero.addEventListener("pointerleave", () => (zeiger = null));
    hero.addEventListener("click", (e) => {
        if ((e.target as Element).closest("a")) return;
        if (zeiger) kippenBis = performance.now() + 900;
        else {
            zielX = (bx - ort(e as PointerEvent).x) / s;
            phase = phasenzeit = 0;
        }
    });

    let id = 0, letzte = 0;
    const lauf = (zeit: number) => {
        schritt(Math.min(.04, (zeit - letzte) / 1000), zeit);
        letzte = zeit;
        id = requestAnimationFrame(lauf);
    };
    new IntersectionObserver(([e]) => {
        cancelAnimationFrame(id);
        if (!e.isIntersecting) return;
        letzte = performance.now();
        id = requestAnimationFrame(lauf);
    }).observe(svg);
}

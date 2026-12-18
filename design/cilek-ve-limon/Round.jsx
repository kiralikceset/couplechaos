import {
  Screen,
  Head,
  Icon,
  Toy,
  Btn,
  Stamp,
  Avatar,
  Round,
  Coins,
  Muse,
  Shine,
  Scribble,
  Ring,
  Live,
  pens,
  palette,
  sharedPens,
} from "./elements";
import { sketches } from "./sketches";
const clues = ["Uyurken olur", "Burnundan gelir", "Çok sesli"];
export function Art({ n = 0 }) {
  let colors = [
    palette.white,
    [
      pens[4],
      palette.strawberry,
      palette.lemon,
      pens[3],
      palette.lemon,
      pens[4],
      pens[5],
      palette.lemon,
    ][n],
    n === 2 ? palette.strawberry : palette.lemon,
  ];
  return (
    <svg
      className="art"
      viewBox="0 0 120 120"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {sketches[n].map((d, i) =>
        d
          .split("M")
          .slice(1)
          .map((part, j) => (
            <path
              key={i + "a" + j}
              d={"M" + part}
              pathLength={1}
              stroke={colors[i]}
              strokeWidth={2.26 + ((i + j) % 3) / 4}
            />
          ))
      )}
    </svg>
  );
}
function Clock({ s = 12, total = 20 }) {
  return (
    <div className="clock">
      <svg viewBox="0 0 48 48">
        <circle cx={24} cy={24} r={21} stroke="var(--line)" />
        <circle
          cx={24}
          cy={24}
          r={21}
          pathLength={100}
          stroke="var(--strawberry)"
          strokeDasharray={(s / total) * 100 + " 100"}
          transform="rotate(-90 24 24)"
        />
      </svg>
      {s}
    </div>
  );
}
function Phase({ artist = false, draw = false }) {
  return (
    <header className="spread phase">
      <Clock s={draw ? 12 : 4} total={draw ? 20 : 7} />
      <div className="fill">
        <div className="small">1. TUR · {artist ? "MİRA" : "DENİZ"}</div>
        <h2>
          {artist
            ? draw
              ? "Çiz ve tahmin et"
              : "İpuçlarını oku"
            : draw
              ? "Mira çiziyor"
              : "İpucu ver"}
        </h2>
      </div>
      {artist ? (
        draw ? (
          <Btn gold end="Check">
            Bitti
          </Btn>
        ) : (
          <Avatar />
        )
      ) : (
        <Coins />
      )}
    </header>
  );
}
function Ready() {
  return (
    <div className="three ready">
      {["7 harfli", "İlk harf", "Emoji ipucu"].map((t, i) => (
        <button key={t}>
          {t}
          <span>
            <Toy n={6} w={19} />
            {[1, 2, 4][i]}
          </span>
        </button>
      ))}
    </div>
  );
}
function Composer({ live }) {
  return (
    <div className="compose spread">
      <span>{live ? "Bir ipucu daha yaz…" : "İpucu yaz…"}</span>
      <button>
        <Icon name="SendHorizontal" size={20} />
      </button>
    </div>
  );
}
function Clues({ mine = false }) {
  return (
    <div className={"cluegroup col " + (mine ? "mine" : "")}>
      <div className="row">
        <Avatar partner w={27} />
        Deniz {mine ? "· Sen" : ""}
      </div>
      {clues.slice(0, 2).map(c => (
        <div key={c} className="bubble">
          {c}
        </div>
      ))}
    </div>
  );
}
function Describe() {
  return (
    <Screen name="clue" tone="dark">
      <Phase />
      <div className="secret">
        <div>
          <div className="small row">
            <Icon name="EyeOff" size={16} />
            GİZLİ KELİME
          </div>
          <h1>Horlama</h1>
          <p>Kelimeyi kullanmadan anlat.</p>
        </div>
        <Toy n={15} w={112} />
      </div>
      <div className="center hand readyNote">İpuçlarını Mira görecek.</div>
      <Clues mine />
      <div className="fill"></div>
      <Btn gold icon="Pencil">
        Mira çizsin
      </Btn>
      <div className="small readyTitle">HAZIR İPUÇLARI</div>
      <Ready />
      <Composer />
    </Screen>
  );
}
function Read() {
  return (
    <Screen name="read" tone="dark">
      <Phase artist />
      <div className="readhero stack fill">
        <div className="mascot">
          <Shine />
          <Muse />
        </div>
        <div>
          <h1>Sıra sende, Mira!</h1>
          <p>
            Tuval açılınca ipuçlarına göre çiz
            <br />
            ve dört seçenekten birini seç.
          </p>
        </div>
      </div>
      <Clues />
      <div className="typing row">
        <span className="dots">
          <i />
          <i />
          <i />
        </span>
        Deniz yazıyor…
      </div>
      <div className="waitbar">
        <div className="spread">
          <b>Tuval açılıyor</b>
          <span>4 sn</span>
        </div>
        <div className="track">
          <i />
        </div>
      </div>
    </Screen>
  );
}
function Board({ n = 0, tools = false }) {
  return (
    <div className="board fill">
      {tools && (
        <div className="editbar">
          <Icon name="Undo2" />
          <Icon name="Trash2" size={18} />
        </div>
      )}
      <Art n={n} />
    </div>
  );
}
function Pens({ active = 2 }) {
  return (
    <div className="pens spread">
      {pens.map((p, i) => (
        <button
          key={i}
          className={i === active ? "active" : ""}
          style={{ "--pen": p }}
        >
          <span>{i === active && <Icon name="Pencil" size={16} />}</span>
        </button>
      ))}
      <button>
        <Icon name="Eraser" size={22} />
      </button>
    </div>
  );
}
function Draw() {
  return (
    <Screen name="draw" tone="dark">
      <Phase artist draw />
      <div className="from row">
        <Avatar w={27} partner />
        Deniz’in ipuçları
      </div>
      <div className="hints">
        {clues.map((c, i) => (
          <span key={i}>{c}</span>
        ))}
      </div>
      <Board tools />
      <Pens />
      <div className="spread guess">
        <b>Bu ne?</b>
        <span>Çizerken tahminini seç</span>
      </div>
      <div className="two answers">
        {["Ampul", "Horlama", "Çorap", "Duş"].map((t, i) => (
          <button key={i} className={i === 1 ? "sel" : ""}>
            {i === 1 && <Icon name="Check" size={19} sw={3} />}
            {t}
          </button>
        ))}
      </div>
    </Screen>
  );
}
function Watch() {
  return (
    <Screen name="watch" tone="dark">
      <Phase draw />
      <div className="spread word">
        <div className="row">
          <Icon name="EyeOff" size={17} />
          Gizli kelime <b>Horlama</b>
        </div>
        <Live>CANLI</Live>
      </div>
      <Board />
      <div className="row current">
        <Avatar w={31} />
        <span>Mira’nın tahmini</span>
        <b>Horlama</b>
      </div>
      <div className="hints">
        {clues.map((c, i) => (
          <span key={i}>{c}</span>
        ))}
      </div>
      <Ready />
      <Composer live />
    </Screen>
  );
}
function Co() {
  return (
    <Screen name="together" tone="dark">
      <header className="spread phase">
        <Clock s={8} total={15} />
        <h2 className="fill">Ortak tuval</h2>
        <Btn gold end="Check">
          Bitti
        </Btn>
      </header>
      <div className="row togetherword">
        <div className="fill">
          <div className="small">BİRLİKTE ÇİZİN</div>
          <h1>Pizza</h1>
        </div>
        <div className="row">
          <Avatar partner w={32} />
          <span>Deniz çiziyor</span>
        </div>
      </div>
      <Board n={2} />
      <div className="pens spread shared">
        {sharedPens.map((p, i) => (
          <button
            key={i}
            className={i === 0 ? "active" : ""}
            style={{ "--pen": p }}
          >
            <span />
          </button>
        ))}
      </div>
      <div className="spread emotes">
        <button>
          <i />
        </button>
        {["😂", "🔥", "😱", "😍", "🤡", "👏"].map(n => (
          <button key={n}>{n}</button>
        ))}
      </div>
    </Screen>
  );
}
function Judge() {
  return (
    <Screen name="judge" tone="pink">
      <div className="judgeHead spread">
        <div>
          <div className="small">1. TUR · JÜRİ</div>
          <h1>
            Diva
            <br />
            inceliyor.
          </h1>
        </div>
        <div className="halo">
          <Shine />
          <Muse pose="judge" />
        </div>
      </div>
      <div className="card artwork fill">
        <div className="spread">
          <span className="row">
            <Avatar w={31} />
            <b>Mira’nın çizimi</b>
          </span>
          <span className="small">HORLAMA</span>
        </div>
        <Board />
      </div>
      <div className="steps card">
        {[
          "Çizgilere baktı",
          "Kelimeyle karşılaştırdı",
          "Puanını düşünüyor",
        ].map((s, i) => (
          <div key={s} className="row">
            <span>
              {i === 2 ? (
                <Icon name="LoaderCircle" size={20} />
              ) : (
                <Icon name="Check" size={17} sw={3} />
              )}
            </span>
            {s}
          </div>
        ))}
      </div>
    </Screen>
  );
}
function Waves() {
  return (
    <div className="wave row">
      <Icon name="Volume2" size={15} />
      {[3, 7, 12, 8, 5, 11, 14, 6, 4, 9, 5, 2].map((x, i) => (
        <i key={i} style={{ height: x }} />
      ))}
    </div>
  );
}
function Result({ low = false }) {
  return (
    <Screen name={low ? "miss" : "result"} tone="pink">
      <Head
        exit="X"
        title={low ? "2. tur sonucu" : "1. tur sonucu"}
        right={<Coins n={low ? 54 : 52} />}
      />
      <div className="resultTitle stack">
        <h1>{low ? "Kedi" : "Horlama"}</h1>
        <div className={"answerTag row " + (low ? "wrong" : "")}>
          <Icon name={low ? "X" : "Check"} size={17} sw={3} />
          {low ? "Yanlış tahmin · Tilki" : "Doğru tahmin"}
          <span>
            <Toy n={6} w={20} />+{low ? 2 : 5}
          </span>
        </div>
      </div>
      <div className="card entry fill">
        <div className="spread">
          <div className="row">
            <Avatar w={29} partner={low} />
            <b>{low ? "Deniz’in" : "Mira’nın"} çizimi</b>
          </div>
          <span className="small">{low ? "EYVAH" : "ŞAHESER"}</span>
        </div>
        <Board n={low ? 1 : 0} />
        <div className="spread response">
          <Muse pose={low ? "low" : "win"} />
          <div className="fill">
            <div className="row">
              <b className="small">DİVA</b>
              <Waves />
            </div>
            <p className="hand">
              {low
                ? "Kedi mi? Ben bıyıklı patates sanmıştım."
                : "Sesini bile duydum. Maalesef."}
            </p>
          </div>
          <Ring n={low ? 28 : 94} w={73} />
        </div>
      </div>
      <div className="row card betinfo">
        <Toy n={9} w={38} />
        <div className="fill">
          <b>{low ? "Deniz sana bir kahve borçlu!" : "İddia devam ediyor"}</b>
          <small>
            {low
              ? "Mira 114  ·  Deniz 28"
              : "Mira 94 + 20 = 114 puan. Sıra Deniz’de."}
          </small>
        </div>
      </div>
      <div className="endrow">
        <Btn gold icon="RotateCcw">
          Tekrar oyna
        </Btn>
        <Btn icon="Clapperboard">Video</Btn>
        <Btn icon="Image">Resim</Btn>
      </div>
    </Screen>
  );
}
export const RoundViews = [
  <Describe />,
  <Read />,
  <Draw />,
  <Watch />,
  <Judge />,
  <Result />,
  <Result low />,
  <Co />,
];

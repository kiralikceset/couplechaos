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
  Dock,
  Ring,
} from "./elements";
import { Art } from "./Round";
function Album() {
  return (
    <Screen name="album">
      <Head title="Anılar" right={<Avatar />} />
      <div className="spread albumTitle">
        <div>
          <h1>Anı albümü</h1>
          <p>Deniz ile 20 çizim</p>
        </div>
        <Toy n={4} w={70} />
      </div>
      <div className="row card movie foil">
        <div className="filmIcon">
          <Icon name="Clapperboard" size={26} />
        </div>
        <div className="fill">
          <h3>En kötü çizimlerimiz</h3>
          <small>En düşük 5 puandan bir video</small>
        </div>
        <Icon name="ChevronRight" size={19} />
      </div>
      <div className="spread albumSub">
        <b>Son çizimler</b>
        <span className="row">
          <Icon name="ChartNoAxesColumn" size={17} />
          Özet
        </span>
      </div>
      <div className="gallery two fill">
        {["Horlama", "Kedi", "Pizza", "Gitar"].map((s, i) => (
          <div key={i} className="card print">
            <div className="board fill">
              <Art n={[0, 1, 2, 4][i]} />
            </div>
            <div className="spread">
              <div>
                <b>{s}</b>
                <small>{i < 2 ? "Bugün" : "Dün"}</small>
              </div>
              <Ring compact w={36} n={[94, 28, 71, 52][i]} />
            </div>
          </div>
        ))}
      </div>
      <Dock current={1} />
    </Screen>
  );
}
function Ranking() {
  return (
    <Screen name="ranking">
      <Head title="Sıralama" right={<Avatar />} />
      <div className="stack rankTop">
        <Toy n={3} w={84} />
        <h1>Günün en iyileri</h1>
        <p>Herkes aynı kelimeyi çiziyor.</p>
      </div>
      <div className="podium">
        {["İpek & Efe", "Ada & Can", "Nil & Ege"].map((s, i) => (
          <div key={i} className="card stack">
            <div className="player">
              <span>{["İE", "AC", "NE"][i]}</span>
              <i>{[2, 1, 3][i]}</i>
            </div>
            <h3>{s}</h3>
            <b>{[92, 98, 85][i]}</b>
          </div>
        ))}
      </div>
      <div className="card rows ranklist fill">
        {[
          "Mira & Deniz",
          "Ali & Ece",
          "Eylül & Ata",
          "Duru & Cem",
          "Ege & Lara",
        ].map((s, i) => (
          <div className="row" key={i}>
            <span>{i + 4}</span>
            {!i ? <Avatar w={31} /> : <i>{s.charAt(0)}</i>}
            <b className="fill">
              {s}
              {!i && <em>SEN</em>}
            </b>
            <b>{[81, 76, 69, 67, 64][i]}</b>
          </div>
        ))}
      </div>
      <Btn gold icon="CalendarDays">
        Günün kelimesini oyna
      </Btn>
      <Dock current={2} />
    </Screen>
  );
}
function Daily() {
  return (
    <Screen name="daily">
      <Head title="Günün kelimesi" right={<Round icon="Trophy" />} />
      <div className="card glo dailyHero stack fill">
        <Stamp k="8 SA 17 DK KALDI" icon="Clock3" />
        <div className="deto">
          <Shine />
          <Toy n={2} w={163} />
        </div>
        <div className="secretTiles">
          {[1, 2, 3, 4].map(i => (
            <i key={i}>?</i>
          ))}
        </div>
        <div>
          <h1>
            Bugünün kelimesi
            <br />
            ne olabilir?
          </h1>
          <p>
            İlk turda herkes aynı kelimeyi çizer.
            <br />
            Puanını Diva verir.
          </p>
        </div>
      </div>
      <div className="row card wager">
        <Toy n={9} w={48} />
        <div className="fill">
          <span className="small">İDDİA</span>
          <h3>Kaybeden kahve ısmarlar</h3>
        </div>
        <Icon name="ChevronRight" />
      </div>
      <Btn gold icon="Zap">
        Oda oluştur
      </Btn>
      <div className="two">
        <Btn icon="Link2">Kodla katıl</Btn>
        <Btn icon="Bot">Yapay zekâ ile</Btn>
      </div>
    </Screen>
  );
}
function Stats({ pairs }) {
  return (
    <div className="three stats">
      {pairs.map(([n, t]) => (
        <div className="stack" key={t}>
          <h2>{n}</h2>
          <small>{t}</small>
        </div>
      ))}
    </div>
  );
}
function Profile() {
  return (
    <Screen name="profile">
      <Head title="Profil" right={<Coins n={54} add />} />
      <div className="card foil profileHead">
        <div className="row">
          <Avatar w={64} />
          <div className="fill">
            <h2>Mira</h2>
            <p>Seviye 3 · Deniz ile</p>
          </div>
          <Round icon="Pencil" size={17} />
        </div>
        <Stats
          pairs={[
            [24, "Oyun"],
            [16, "Doğru tahmin"],
            [7, "Günlük seri"],
          ]}
        />
      </div>
      <div className="card spread upgrade">
        <Toy n={5} w={49} />
        <div className="fill">
          <b>Couple Chaos Premium</b>
          <small>Tek üyelik, iki oyuncu</small>
        </div>
        <Icon name="ChevronRight" />
      </div>
      <div className="card rows fill prefs">
        {[
          "Anı albümü",
          "Başarılar",
          "Dil",
          "Ses efektleri",
          "Hesap ve veriler",
        ].map((s, i) => (
          <div key={s} className="row">
            {i < 2 ? (
              <Toy n={[4, 3][i]} w={32} />
            ) : (
              <Icon
                name={["", "", "Languages", "Volume2", "ShieldCheck"][i]}
                size={22}
              />
            )}
            <span className="fill">{s}</span>
            {i === 2 ? (
              <small>Türkçe</small>
            ) : i === 1 ? (
              <small>8 rozet</small>
            ) : null}
            {i === 3 ? (
              <span className="switch" />
            ) : (
              <Icon name="ChevronRight" size={18} />
            )}
          </div>
        ))}
      </div>
      <div className="center links">
        Gizlilik　 ·　 Kullanım koşulları　 ·　 Destek
      </div>
      <Dock current={3} />
    </Screen>
  );
}
function Badges() {
  return (
    <Screen name="badges">
      <Head title="Başarılar" right={<Avatar />} />
      <div className="card foil streak">
        <div className="spread">
          <div>
            <div className="small yellow">OYUN SERİSİ</div>
            <h1>7 gün</h1>
            <p>En uzun serin 9 gün</p>
          </div>
          <div className="relative">
            <Shine />
            <Toy n={7} w={109} />
          </div>
        </div>
        <Stats
          pairs={[
            [24, "Oyun"],
            [4, "Paylaşım"],
            [8, "Rozet"],
          ]}
        />
      </div>
      <div className="spread albumSub">
        <b>Rozetlerin</b>
        <small>8 kazanıldı</small>
      </div>
      <div className="three badgesGrid fill">
        {[
          "İlk oyun",
          "Beşli",
          "On numara",
          "Paylaşımcı",
          "3 günlük seri",
          "7 günlük seri",
          "20 oyun",
          "Kaşif",
          "İki hafta",
        ].map((t, i) => (
          <div className={"card stack " + (i === 8 ? "locked" : "")} key={t}>
            <Toy n={[0, 6, 3, 4, 7, 5, 10, 11, 2][i]} w={59} />
            <b>{t}</b>
            {i === 8 && <Icon name="LockKeyhole" size={16} />}
          </div>
        ))}
      </div>
    </Screen>
  );
}
function Premium() {
  return (
    <Screen name="premium">
      <Head
        title="Premium"
        exit="X"
        right={<button className="restore">Geri yükle</button>}
      />
      <div className="card glo subtop stack fill">
        <div className="vip">
          <Shine />
          <Muse pose="win" />
          <Toy n={5} w={55} />
        </div>
        <div className="subhead">
          <h1>Tek üyelik, iki oyuncu.</h1>
          <p>Sınırsız oyunun keyfini birlikte çıkarın.</p>
        </div>
        <div className="perks col">
          {[
            "4 özel konu ve kendi kelimeleriniz",
            "12 Premium iddia",
            "300 anı ve en kötü çizimler videosu",
            "Haftalık 100 jeton, oyunlarda 2 kat jeton",
          ].map((s, i) => (
            <div className="row" key={i}>
              <Toy n={[0, 9, 4, 6][i]} w={32} />
              <span>{s}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="two offer">
        <div className="card chosen">
          <i className="check">
            <Icon name="Check" size={14} sw={3} />
          </i>
          <b>Yıllık</b>
          <h2>₺599,99</h2>
          <small>7 gün ücretsiz</small>
        </div>
        <div className="card">
          <i className="radio"></i>
          <b>Aylık</b>
          <h2>₺79,99</h2>
          <small>Her ay yenilenir</small>
        </div>
      </div>
      <Btn gold>7 gün ücretsiz dene</Btn>
      <div className="fine stack">
        <b>Sonra ₺599,99/yıl · İstediğin zaman iptal et</b>
        <span>Gizlilik　 ·　 Kullanım koşulları</span>
      </div>
    </Screen>
  );
}
function Store() {
  return (
    <Screen name="store">
      <Head title="Jeton al" exit="X" right={<Coins n={54} />} />
      <div className="stack shopHero fill">
        <div className="pile">
          <Shine />
          <Toy n={6} w={88} />
          <Toy n={6} w={96} />
          <Toy n={6} w={123} />
        </div>
        <div>
          <h1>Bir ipucu daha?</h1>
          <p>İpucunu jetonla açabilirsin.</p>
        </div>
      </div>
      <div className="col packs">
        {["60", "200", "500"].map((t, i) => (
          <div key={i} className={"row card " + (i === 1 ? "chosen" : "")}>
            <div className="coinGroup">
              {[0, 1, 2].slice(0, i + 1).map(y => (
                <Toy key={y} n={6} w={37} />
              ))}
            </div>
            <div className="fill">
              <h3>{t} jeton</h3>
              {i > 0 && (
                <small>{i === 1 ? "En çok alınan" : "En avantajlı"}</small>
              )}
            </div>
            <b>{["₺29,99", "₺89,99", "₺179,99"][i]}</b>
          </div>
        ))}
      </div>
      <div className="card earn">
        <h3>Oynayarak da kazanırsın</h3>
        <div className="spread">
          <span>Her tur</span>
          <Coins n="+2" />
        </div>
        <div className="spread">
          <span>Doğru tahmin</span>
          <Coins n="+3" />
        </div>
      </div>
    </Screen>
  );
}
export const Extras = [
  <Album />,
  <Daily />,
  <Ranking />,
  <Badges />,
  <Profile />,
  <Premium />,
  <Store />,
];

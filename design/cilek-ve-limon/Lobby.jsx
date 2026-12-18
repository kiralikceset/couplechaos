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
} from "./elements";
function Logo() {
  return (
    <div className="logo">
      Couple Chaos
      <Scribble color="lemon" />
    </div>
  );
}
function Home() {
  return (
    <Screen name="home" tone="pink">
      <header className="spread">
        <div className="row">
          <Avatar />
          <div>
            <span className="small">MERHABA</span>
            <h3>Mira</h3>
          </div>
        </div>
        <div className="row">
          <div className="coin">
            <Toy n={7} w={27} />7
          </div>
          <Coins add />
          <Round>
            <Toy n={5} w={31} />
          </Round>
        </div>
      </header>
      <div className="homeTitle">
        <Logo />
      </div>
      <div className="card foil feature fill">
        <div className="featureTop fill">
          <div className="lead">
            <Stamp />
            <h1>
              Klasik
              <br />
              mod
              <Scribble type="line" color="strawberry" />
            </h1>
          </div>
          <div className="heroArt">
            <Shine />
            <Muse />
          </div>
        </div>
        <p>Biri ipucu verir, diğeri çizer ve tahmin eder.</p>
        <Btn gold>
          <Icon name="Play" size={18} fill="currentColor" />
          Oyna
          <Icon name="ArrowRight" size={23} />
        </Btn>
      </div>
      <div className="two modes">
        {["Ortak tuval", "Yapay zekâ ile oyna"].map((s, i) => (
          <div key={i} className="card">
            <Toy n={i} w={68} />
            <Icon name="ArrowUpRight" />
            <h3>{s}</h3>
          </div>
        ))}
      </div>
      <div className="card day row">
        <Toy n={2} w={54} />
        <div className="fill">
          <h3>Günün kelimesi</h3>
          <small className="row">
            <Icon name="Clock3" size={14} />8 sa 17 dk kaldı
          </small>
        </div>
        <div className="tiles">
          <i />
          <i />
          <i />
          <i />
        </div>
        <Icon name="ChevronRight" />
      </div>
      <Dock />
    </Screen>
  );
}
function Welcome() {
  return (
    <Screen name="welcome" tone="pink">
      <div className="spread">
        <span className="row">
          <Icon name="Globe" size={17} />
          Türkçe
          <Icon name="ChevronDown" size={14} />
        </span>
        <Round icon="Volume2" size={19} />
      </div>
      <div className="stack fill splash">
        <div className="titleMark">
          Couple
          <br />
          <span>Chaos</span>
          <Scribble type="heart" color="lemon" />
        </div>
        <div className="halo">
          <Shine />
          <Muse pose="judge" />
        </div>
        <div>
          <h2>Çiziminizi göreyim.</h2>
          <p className="hand">Acımam, haberiniz olsun.</p>
        </div>
      </div>
      <Btn gold end="ArrowRight">
        Başla
      </Btn>
      <Btn icon="CircleHelp">Nasıl oynanır?</Btn>
    </Screen>
  );
}
function Host({ solo = false }) {
  return (
    <Screen name={solo ? "solo" : "host"}>
      <Head
        title={solo ? "Yapay zekâ ile oyna" : "Klasik mod"}
        right={<Avatar />}
      />
      {solo && (
        <div className="row card foil bot">
          <Toy n={1} w={84} />
          <div className="fill">
            <h3>İlk turda sen çiz.</h3>
            <p>Yapay zekâ ipucu verecek. Sonraki turda roller değişecek.</p>
          </div>
        </div>
      )}
      <div className="intro">
        <h1>Konu seç</h1>
        <p>Gizli kelime bu konudan gelecek.</p>
      </div>
      <div className="three topics fill">
        {[
          "Karışık",
          "Evde",
          "Randevu",
          "Tatil",
          "Mutfak",
          "Evcil hayvanlar",
          "Günlük hayat",
          "Aşk",
          "Özel günler",
        ].map((s, i) => (
          <button key={i} className={"card stack " + (i === 1 ? "chosen" : "")}>
            <Toy n={[0, 8, 15, 11, 13, 14, 9, 10, 4][i]} w={48} />
            {s}
            {i === 1 && (
              <i className="check">
                <Icon name="Check" size={13} sw={3.2} />
              </i>
            )}
          </button>
        ))}
      </div>
      <div className="spread">
        <div className="row">
          <Toy n={5} w={24} />
          <b>Premium konular</b>
        </div>
        <Icon name="ChevronRight" size={19} />
      </div>
      <div className="three premiumrow">
        {["Romantik", "Ters köşe", "Beyazperde"].map((s, i) => (
          <button className="card" key={s}>
            <Icon name="LockKeyhole" size={13} />
            {s}
          </button>
        ))}
      </div>
      {solo ? (
        <Btn gold icon="Play">
          Başla
        </Btn>
      ) : (
        <>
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
            <Btn icon="Shuffle">Rastgele</Btn>
          </div>
        </>
      )}
    </Screen>
  );
}
function Wager() {
  return (
    <Screen name="bet">
      <Head title="İddia" right={<Avatar />} />
      <div className="intro">
        <h1>Kaybeden ne yapsın?</h1>
        <p>İki turun toplam puanı belirler.</p>
      </div>
      <div className="card foil bigbet">
        <div className="col">
          <span className="small yellow">SEÇİLEN İDDİA</span>
          <h2>
            Bir kahve
            <br />
            ısmarlasın.
          </h2>
        </div>
        <div className="betart">
          <Shine />
          <Toy n={9} w={117} />
        </div>
      </div>
      <div className="two tabs">
        <button>Ücretsiz</button>
        <button>
          <Toy n={5} w={24} />
          Premium
        </button>
      </div>
      <div className="card rows fill">
        {[
          "İddia yok",
          "Bir kahve ısmarlasın",
          "Bulaşıkları yıkasın",
          "Bu akşam filmi kazanan seçsin",
          "5 dakika masaj yapsın",
          "Bir tatlı ısmarlasın",
          "3 içten iltifat etsin",
        ].map((s, i) => (
          <div key={i} className={"row " + (i === 1 ? "picked" : "")}>
            <Icon
              name={
                [
                  "Ban",
                  "Coffee",
                  "Utensils",
                  "Clapperboard",
                  "HandHeart",
                  "CakeSlice",
                  "MessageCircleHeart",
                ][i]
              }
            />
            <span className="fill">{s}</span>
            <i className="radio">
              {i === 1 && <Icon name="Check" size={15} sw={3} />}
            </i>
          </div>
        ))}
      </div>
      <Btn gold end="Check">
        Seçimi onayla
      </Btn>
    </Screen>
  );
}
function Waiting() {
  return (
    <Screen name="waiting" tone="pink">
      <Head title="Klasik mod" right={<Avatar />} />
      <div className="await fill stack">
        <div className="couplet">
          <span className="halo">
            <Shine />
            <Muse />
          </span>
          <Scribble color="ink" />
          <Scribble type="star" color="lemon" />
        </div>
        <div>
          <h1>Odan hazır!</h1>
          <p>Partnerin katılınca oyun başlayacak.</p>
        </div>
      </div>
      <div className="card ticket">
        <div className="spread">
          <span className="small">ODA KODU</span>
          <span className="row">
            <Icon name="Copy" size={15} />
            Kopyala
          </span>
        </div>
        <div className="code">
          {"K7Q2MX".split("").map(l => (
            <b key={l}>{l}</b>
          ))}
        </div>
        <div className="tear"></div>
        <div className="spread">
          <div className="row">
            <Avatar w={34} />
            <b>Mira</b>
          </div>
          <Scribble color="strawberry" />
          <div className="row">
            Bekleniyor{" "}
            <span className="dots">
              <i />
              <i />
              <i />
            </span>
          </div>
        </div>
      </div>
      <div className="center betnote">
        <Toy n={9} w={28} />
        Kaybeden kahve ısmarlar.
      </div>
      <Btn gold icon="Share2">
        Davet bağlantısını paylaş
      </Btn>
      <Btn icon="MessageCircle">WhatsApp ile gönder</Btn>
    </Screen>
  );
}
function How() {
  return (
    <Screen name="how">
      <Head title="Nasıl oynanır?" right={<Round icon="X" />} />
      <div className="intro">
        <h1>
          Biriniz anlatır,
          <br />
          diğeriniz çizer.
        </h1>
      </div>
      <div className="card row howpiece">
        <Toy n={15} w={72} />
        <div className="fill">
          <span className="small">01　ANLATAN</span>
          <h3>İpucu yaz</h3>
          <p>Gizli kelimeyi sadece sen görürsün. Adını yazmak yasak!</p>
        </div>
      </div>
      <div className="card row howpiece">
        <Toy n={0} w={72} />
        <div className="fill">
          <span className="small">02　ÇİZEN</span>
          <h3>Çiz ve tahmin et</h3>
          <p>İpuçlarına göre çiz. Çizerken dört seçenekten birini seç.</p>
        </div>
      </div>
      <div className="card foil lastpiece row fill">
        <div className="fill">
          <span className="small">03　JÜRİ</span>
          <h3>Söz Diva’da</h3>
          <p>
            Çizimini puanlar ve yorumlar. Doğru tahmin ekstra jeton kazandırır.
          </p>
        </div>
        <div className="howart">
          <Shine />
          <Muse pose="judge" />
        </div>
      </div>
      <Btn gold end="ArrowRight">
        Hadi oynayalım
      </Btn>
    </Screen>
  );
}
export const Lobby = [
  <Welcome />,
  <How />,
  <Home />,
  <Host />,
  <Wager />,
  <Waiting />,
];
export const Solo = <Host solo />;

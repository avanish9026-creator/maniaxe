import { useMemo, useState } from "react";
import { Button, Card, Empty, Icon, PageHead, useCopy } from "../lib/ui";

// Dropbox links for every build, source and asset file. To add or change one, edit this list and rebuild.
// g = group heading, f = file name, s = file size (as Dropbox shows it), u = Dropbox share link.
const FILES = [{"g": "DayBox", "f": "LB-Admin-Logo-Downloads.zip", "s": "905 KB", "u": "https://drive.google.com/file/d/1x-NgEGpGkmpEPAmjW9r6gCGvQWe9HGaO/view?usp=drive_link"},{"g": "Maniaxe", "f": "Saylo-Source-Backup.zip", "s": "16.5 MB", "u": "https://drive.google.com/file/d/1h9PpBtwOF1z86cfszI8y8l-oYKNcGa7P/view?usp=drive_link"},{"g": "DayBox", "f": "dbx-android-app-7212.zip", "s": "246 MB", "u": "https://drive.google.com/file/d/1vWWGInNTL4SHUSNL6AC7nGyFqdxEoWFx/view?usp=drive_link"},{"g": "DayBox", "f": "LB-Admin-1.zip", "s": "71.9 MB", "u": "https://drive.google.com/file/d/1eLAytnjlGPkyAQQd6HyMjVNZccJJPsDS/view?usp=drive_link"},{"g": "DayBox", "f": "DBX-SRC-7212.zip", "s": "3.1 MB", "u": "https://drive.google.com/file/d/1s81uC0sUrRpG94069I_I53OMbK75PFi4/view?usp=drive_link-----"},{"g": "App installers (APK)", "f": "DayBox-7-2-12.apk", "s": "47.1 MB", "u": "https://drive.google.com/file/d/1Z3rmLqfylvG6uidjZ_aGpRG1jnQ9m0ja/view?usp=drive_link"},{"g": "Maniaxe", "f": "Railpace.zip", "s": "2.1 MB", "u": "https://drive.google.com/file/d/1rORb5Wt-VpTa5dcHkVIFbeUkDJT_qLT-/view?usp=sharing"},{"g": "DayBox", "f": "DayBox-logo.png", "s": "678 KB", "u": "https://drive.google.com/file/d/1Y2jhNZw7NZF3WyLdMyXg2RArSGX_OsuK/view?usp=drive_link"},{"g": "Maniaxe", "f": "MNX-DBX-7212.zip", "s": "7.3 MB", "u": "https://drive.google.com/file/d/1B_yO1FF4PElNC6DzkaFqqGyyJ-NkZSTY/view?usp=sharing"},

  {"g": "App installers (APK)", "f": "Ledra-1-2-3.apk", "s": "17.27 MB", "u": "https://www.dropbox.com/scl/fi/68c7yg3fuxlknemc84ycz/Ledra-1-2-3.apk?rlkey=5wwegvixpb2p9ejj40jhc46gv&st=278kfe7s&dl=0"},
  {"g": "App installers (APK)", "f": "Reelingo_D-0-1.apk", "s": "112.36 MB", "u": "https://www.dropbox.com/scl/fi/mvyckz4pzkbfyg8mturrx/Reelingo_D-0-1.apk?rlkey=2iasjka1rt4q2qeby27ftyeqw&st=olgwhw4w&dl=0"},
  {"g": "App installers (APK)", "f": "Trakey-5-2-0.apk", "s": "—", "u": "https://github.com/avanish9026-creator/maniaxe/releases/download/v7.2.12/Trakey-5-2-0.apk"},
  {"g": "DayBox", "f": "TKY_512_DOT-ANDROID.zip", "s": "8.44 KB", "u": "https://www.dropbox.com/scl/fi/ukrxhk9amzjeemy2zbjia/TKY_512_DOT-ANDROID.zip?rlkey=1hs08o5ztytbllav81jr8j3ai&st=v5vuglcy&dl=0"},
  {"g": "DayBox", "f": "TKY_ADM_V05.zip", "s": "2.5 MB", "u": "https://www.dropbox.com/scl/fi/wqc2fjvvjdak1vsghio67/TKY_ADM_V05.zip?rlkey=b6p46a203awc0hikmxh1knllz&st=fjehyegb&dl=0"},
  {"g": "DayBox", "f": "TKY_ASSET_512.zip", "s": "46.3 MB", "u": "https://www.dropbox.com/scl/fi/tbno2zqu0cfoikme33r5i/TKY_ASSET_512.zip?rlkey=skg8s1pp2f3ocd4kemww87au9&st=6gl94flr&dl=0"},
  {"g": "DayBox", "f": "TKY_DOT-WRANGLER.zip", "s": "42.03 KB", "u": "https://www.dropbox.com/scl/fi/ch2mv16alhkpju3rgf67j/TKY_DOT-WRANGLER.zip?rlkey=8v2xjootdwaatyv0xpvcnm89x&st=w8m597vo&dl=0"},
  {"g": "DayBox", "f": "TKY_FIREBASE-RULES.zip", "s": "35.17 KB", "u": "https://www.dropbox.com/scl/fi/4bex3e0slkn3eafn1bh8d/TKY_FIREBASE-RULES.zip?rlkey=y8gaegdtwj8tf7u3pzt6sphd6&st=u2kx7zjb&dl=0"},
  {"g": "DayBox", "f": "TKY_LGL_512.zip", "s": "148.86 KB", "u": "https://www.dropbox.com/scl/fi/8fnnecj4ok2n7447zammw/TKY_LGL_512.zip?rlkey=iphsg9emh61bifdi7ek0j57hm&st=s5567hs4&dl=0"},
  {"g": "DayBox", "f": "TKY_MD_512.zip", "s": "96 KB", "u": "https://www.dropbox.com/scl/fi/cgu7co56bbcj64z7wge8w/TKY_MD_512.zip?rlkey=3r2xwj8azwv0sw5billoty88y&st=2ete4tl5&dl=0"},
  {"g": "DayBox", "f": "TKY_SRC_512-UP.zip", "s": "3.04 MB", "u": "https://www.dropbox.com/scl/fi/1v91veoxspik10gerdo4y/TKY_SRC_512-UP.zip?rlkey=n9f8q64cf95sfk23ig34h64e7&st=p5ledk1y&dl=0"},
  {"g": "DayBox", "f": "TKY_SS_512.zip", "s": "24.47 MB", "u": "https://www.dropbox.com/scl/fi/fei2gkioi8o9hywxg2wr5/TKY_SS_512.zip?rlkey=t28e00bpkbrfh06jiyolh2cui&st=ffod6fhs&dl=0"},
  {"g": "DayBox", "f": "TKY-FRESH-OTHER-FILE.zip", "s": "18.01 MB", "u": "https://www.dropbox.com/scl/fi/1rblbsyqyd2yx431e25tc/TKY-FRESH-OTHER-FILE.zip?rlkey=2tdtyw4m263j5qb4u7vl6fb4y&st=d0rh79xx&dl=0"},
  {"g": "Ledra", "f": "LDA_ASSET_123.zip", "s": "3.04 MB", "u": "https://www.dropbox.com/scl/fi/5l803f0fkyceqn3jj7fx4/LDA_ASSET_123.zip?rlkey=lu2rmzbis7tfr5u7ae39omk1d&st=ii90ac02&dl=0"},
  {"g": "Ledra", "f": "LDA_LGL_123.zip", "s": "6.08 KB", "u": "https://www.dropbox.com/scl/fi/eyvrq9vibz3au37upzq1g/LDA_LGL_123.zip?rlkey=aykurpyggiwuz9cvx6649es6m&st=we9rpbas&dl=0"},
  {"g": "Ledra", "f": "LDA_MD_123.zip", "s": "17.28 KB", "u": "https://www.dropbox.com/scl/fi/t0k9vyzwp4fjmxj3ufow5/LDA_MD_123.zip?rlkey=41qwehjfcmdiisxahrsfnbbq5&st=gd1xs0yh&dl=0"},
  {"g": "Ledra", "f": "LDA_SRC_123.zip", "s": "1.27 MB", "u": "https://www.dropbox.com/scl/fi/lhi9wm44sqn8z7347eynw/LDA_SRC_123.zip?rlkey=nrs5qopsqnisdql7s14njoska&st=melr8605&dl=0"},
  {"g": "Ledra", "f": "LDA_SS_123.zip", "s": "5.14 MB", "u": "https://www.dropbox.com/scl/fi/zdzyv02z9vragfmwgqgk4/LDA_SS_123.zip?rlkey=6kh86zk18uqksx866gzbuqxca&st=at9xnwrq&dl=0"},
  {"g": "Reelingo", "f": "RLO_MD_01.zip", "s": "6.71 KB", "u": "https://www.dropbox.com/scl/fi/3ipat2r8s7qmfm7dhaqb9/RLO_MD_01.zip?rlkey=012bo687p4o2y9t8xim3sa37f&st=boo9sn4m&dl=0"},
  {"g": "Reelingo", "f": "RLO_SRC_01.zip", "s": "501.59 KB", "u": "https://www.dropbox.com/scl/fi/0pnp6za7xz0ny73lh8eme/RLO_SRC_01.zip?rlkey=4i4qxwnk1u3cylpxnknm9yc8k&st=l9bs9r3e&dl=0"},
  {"g": "Reelingo", "f": "RLO_SS_01.zip", "s": "683.29 KB", "u": "https://www.dropbox.com/scl/fi/ahui005wdcvzwx9pkpgni/RLO_SS_01.zip?rlkey=19qqw78l58c86xs78vz4snugs&st=phfscfgp&dl=0"},
  {"g": "Maniaxe", "f": "MNX_SRC_04_UP.zip", "s": "4.67 MB", "u": "https://www.dropbox.com/scl/fi/ucl9fmji77pwqbgx9hhgo/MNX_SRC_04_UP.zip?rlkey=god3hd1203ie3ikopx5cih6n0&st=xzhzobnc&dl=0"},
  {"g": "T-Labs", "f": "TLABS_ASSET.zip", "s": "12.69 MB", "u": "https://www.dropbox.com/scl/fi/q9k4rht2uh4z60uuvhs7b/TLABS_ASSET.zip?rlkey=xv17a29en0qse7za71rdzq4e1&st=qf0flhzp&dl=0"},
  {"g": "T-Labs", "f": "TLABS_CHANGES-512.zip", "s": "29.14 MB", "u": "https://www.dropbox.com/scl/fi/z0cb9397qsq0cx7gluluw/TLABS_CHANGES-512.zip?rlkey=vavsh0hpwy8v3nlu1fpnqoi2r&st=nors8ekg&dl=0"},
  {"g": "T-Labs", "f": "TLABS_OTHER.zip", "s": "24.19 MB", "u": "https://www.dropbox.com/scl/fi/kfhm9gx146l4iue2ayaes/TLABS_OTHER.zip?rlkey=nxmj21e2wsqisl0ow712jees0&st=kxf8bifk&dl=0"},
  {"g": "T-Labs", "f": "TLABS.zip", "s": "80.61 MB", "u": "https://www.dropbox.com/scl/fi/z415o27zpzrx1tma8rine/TLABS.zip?rlkey=ijbmcydwsv0nzbw2eiq5v6v8t&st=ne4tvv6m&dl=0"},
  {"g": "TLP bundles", "f": "TLP_APP_3_APK.zip", "s": "524.04 MB", "u": "https://www.dropbox.com/scl/fi/vro1ifh74a682vrxrmcwl/TLP_APP_3_APK.zip?rlkey=u3gywxehd56krl4yfvoq0d32z&st=72z9mc8e&dl=0"},
  {"g": "TLP bundles", "f": "TLP_WEB_4_SS.zip", "s": "3.83 MB", "u": "https://www.dropbox.com/scl/fi/dm1r4xutf9mj77ywog2ub/TLP_WEB_4_SS.zip?rlkey=e8639tuwwvl4sizljnu1efuf4&st=7cmd9j1x&dl=0"},
  {"g": "TLP bundles", "f": "TLP1-_TKY_V512-UP2.zip", "s": "806.66 MB", "u": "https://www.dropbox.com/scl/fi/5rjr4zlt6rdf0rgsv8x6z/TLP1-_TKY_V512-UP2.zip?rlkey=w53vynx83s8nhesd3u9s66mml&st=3tlifu33&dl=0"},
  {"g": "TLP bundles", "f": "TLP2_LDA_V123.zip", "s": "87.24 MB", "u": "https://www.dropbox.com/scl/fi/uq9pbkq8eniydox5vlzv0/TLP2_LDA_V123.zip?rlkey=nivta0m7k3uwod82eu3fp0n8o&st=714veg0x&dl=0"},
  {"g": "TLP bundles", "f": "TLP3_RLO_V01.zip", "s": "143.96 MB", "u": "https://www.dropbox.com/scl/fi/1fc99dg047ban4wyi330w/TLP3_RLO_V01.zip?rlkey=jh1egojdyfokxadcezu0s2n4a&st=sz0iyjvb&dl=0"},
  {"g": "TLP bundles", "f": "TLP4_MNX_04-UP.zip", "s": "29.33 MB", "u": "https://www.dropbox.com/scl/fi/ea6sxhfr74bcmtzp3lqif/TLP4_MNX_04-UP.zip?rlkey=r25v6mvlwg6zp34tz9v6cqg65&st=tz029ou1&dl=0"},
];

const GROUPS = ["App installers (APK)", "DayBox", "Ledra", "Reelingo", "Maniaxe", "T-Labs", "TLP bundles"];

// Dropbox share links end in dl=0 (opens a preview page). dl=1 makes the same link download straight away.
const direct = (u) => u.match(/^https:\/\/(drive[.]google[.]com\/file|docs[.]google[.]com\/document)\/d\//) ? "https://drive.google.com/uc?export=download&id="+encodeURIComponent(u.split("/")[5]) : u.replace(/([?&])dl=0/, "$1dl=1");

export default function Downloads() {
  const [q, setQ] = useState("");
  const copy = useCopy();
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return FILES.filter((f) => !s || f.f.toLowerCase().includes(s) || f.g.toLowerCase().includes(s));
  }, [q]);

  return (
    <>
      <PageHead title="Downloads" subtitle={FILES.length + " files. Open, download or copy a link."} />
      <div className="toolbar">
        <div className="search-box">
          <Icon name="search" size={17} />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search file name or project" />
        </div>
      </div>
      {!shown.length && <Empty icon="file" title="No files match">Try a different word.</Empty>}
      {GROUPS.map((g) => {
        const rows = shown.filter((f) => f.g === g);
        if (!rows.length) return null;
        return (
          <Card key={g} title={g} subtitle={rows.length + (rows.length === 1 ? " file" : " files")} className="mb">
            <div className="list">
              {rows.map((f) => (
                <div className="list-row dl-row" key={f.u}>
                  <span className="tl-ic accent"><Icon name="file" size={16} /></span>
                  <div className="list-main">
                    <b className="mono">{f.f}</b>
                  </div>
                  <span className="dl-size">{f.s}</span>
                  <div className="dl-actions">
                    <a className="btn btn-soft btn-sm" href={f.u} target="_blank" rel="noopener noreferrer"><Icon name="link" size={15} /><span>Open</span></a>
                    <a className="btn btn-default btn-sm" href={direct(f.u)} rel="noopener noreferrer"><Icon name="download" size={15} /><span>Download</span></a>
                    <Button size="sm" icon="copy" onClick={() => copy(f.u, "Link copied")}>Copy</Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        );
      })}
    </>
  );
}

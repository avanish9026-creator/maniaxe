import { useMemo, useState } from "react";
import { Button, Card, Empty, Icon, PageHead, useCopy } from "../lib/ui";

// Dropbox links for every build, source and asset file. To add or change one, edit this list and rebuild.
// g = group heading, f = file name, s = file size (as Dropbox shows it), u = Dropbox share link.
const FILES = [{"g": "DayBox", "f": "LB-Admin-Logo-Downloads.zip", "s": "905 KB", "u": "https://drive.google.com/file/d/1x-NgEGpGkmpEPAmjW9r6gCGvQWe9HGaO/view?usp=drive_link"},{"g": "Maniaxe", "f": "Saylo-Source-Backup.zip", "s": "16.5 MB", "u": "https://drive.google.com/file/d/1h9PpBtwOF1z86cfszI8y8l-oYKNcGa7P/view?usp=drive_link"},{"g": "DayBox", "f": "dbx-android-app-7212.zip", "s": "246 MB", "u": "https://drive.google.com/file/d/1vWWGInNTL4SHUSNL6AC7nGyFqdxEoWFx/view?usp=drive_link"},{"g": "DayBox", "f": "LB-Admin-1.zip", "s": "71.9 MB", "u": "https://drive.google.com/file/d/1eLAytnjlGPkyAQQd6HyMjVNZccJJPsDS/view?usp=drive_link"},{"g": "DayBox", "f": "DBX-SRC-7212.zip", "s": "3.1 MB", "u": "https://drive.google.com/file/d/1s81uC0sUrRpG94069I_I53OMbK75PFi4/view?usp=drive_link-----"},{"g": "App installers (APK)", "f": "DayBox-8.1.5.apk", "s": "49.4 MB", "u": "https://www.dropbox.com/scl/fi/7nzvo0v5ztbzxgwe3vj9w/DayBox-8.1.5.apk?rlkey=z4subfjl7jpahp401hn7zvvdd&st=bz9qoqvr&dl=0"},
{"g": "App installers (APK)", "f": "DayBox-8.1.4.apk", "s": "64.87 MB", "u": "https://www.dropbox.com/scl/fi/8mj4hnxumu5xzbtsixk60/DayBox-8.1.4.apk?rlkey=47sy0lgseau2nfrcg12wsyh2o&st=xrutmqxx&dl=0"},
{"g": "App installers (APK)", "f": "DayBox-Debug-8.1.1.apk", "s": "80.9 MB", "u": "https://www.dropbox.com/scl/fi/bvjq916u1zcs7brdooer2/DayBox-Debug-8.1.1.apk?rlkey=jf2s4ok3c2jgbl86hsdrq0abi&st=tqzc70g6&dl=0"},
{"g": "App installers (APK)", "f": "DayBox-Preview-8.0.3.apk", "s": "75.19 MB", "u": "https://www.dropbox.com/scl/fi/9klpz3b4w7yf88vg74r83/DayBox-Preview-8.0.3.apk?rlkey=hhmxqujjrddwvixnpycx2n7vy&st=i4vjmj53&dl=0"},
{"g": "App installers (APK)", "f": "DayBox-7-2-12.apk", "s": "47.12 MB", "u": "https://www.dropbox.com/scl/fi/7vkwz7s30h5g5ryl8sqir/DayBox-7-2-12.apk?rlkey=o25fvmohax2shvnxc5bi3jphw&st=0vg5bdva&dl=0"},
{"g": "App installers (APK)", "f": "DayBox-Lab.apk", "s": "77.09 MB", "u": "https://www.dropbox.com/scl/fi/p6g3t4at8j0nexby31buf/DayBox-Lab.apk?rlkey=7out6asdjdn4ztkjukqo964fr&st=6s8i7uw9&dl=0"},
{"g": "App installers (APK)", "f": "DayBox-Release-Test.apk", "s": "64.87 MB", "u": "https://www.dropbox.com/scl/fi/yz91v98gm6ejwj30ijv0h/DayBox-Release-Test.apk?rlkey=bj0epla71623r7rezydzsznj4&st=hkg60nw8&dl=0"},
{"g": "App installers (APK)", "f": "DayBox-aligned.apk", "s": "64.7 MB", "u": "https://www.dropbox.com/scl/fi/7g2766djj74r4ie4idsdd/DayBox-aligned.apk?rlkey=c8553jw2lvdrxhf47t58o5oi6&st=lnk26ug2&dl=0"},
{"g": "App installers (APK)", "f": "DayBox.apk", "s": "75.13 MB", "u": "https://www.dropbox.com/scl/fi/oukx47mmviveg8iefbifo/DayBox.apk?rlkey=idbcyl2jdlylrfec7839siz1k&st=m16n81b4&dl=0"},
{"g": "App installers (APK)", "f": "FilePocket.apk", "s": "47.04 KB", "u": "https://www.dropbox.com/scl/fi/3gfnbfhgfm19gn2lwi8ls/FilePocket.apk?rlkey=ja6futidfg27w9bfs1xpg3zrg&st=2ou9hup2&dl=0"},
{"g": "App installers (APK)", "f": "Ledra-1-2-3.apk", "s": "17.27 MB", "u": "https://www.dropbox.com/scl/fi/z27vbvrltuzvbxobidzlf/Ledra-1-2-3.apk?rlkey=kiaync4l669ft9nogem0ik89z&st=f2oisnk0&dl=0"},
{"g": "App installers (APK)", "f": "Ledra-1-0-3.apk", "s": "16.92 MB", "u": "https://www.dropbox.com/scl/fi/4pqjg2lm34shyl4n15j35/Ledra-1-0-3.apk?rlkey=9orl10hosihpzubkdjiob4o06&st=7sg5mbzx&dl=0"},
{"g": "App installers (APK)", "f": "Reelingo-0-1.apk", "s": "111.69 MB", "u": "https://www.dropbox.com/scl/fi/1c298vecpr6sbvorb3ym7/Reelingo-0-1.apk?rlkey=cl6x3mtkalbvmb85ax9x1hv3c&st=kjwmmmbi&dl=0"},
{"g": "App installers (APK)", "f": "Reelingo-0-1-DBG.apk", "s": "112.36 MB", "u": "https://www.dropbox.com/scl/fi/ay0g8zb6j4djf7lmkwrit/Reelingo-0-1-DBG.apk?rlkey=9nsbtl2nestalngrijes9fl3b&st=w55jkb19&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-5-2-0.apk", "s": "47.15 MB", "u": "https://www.dropbox.com/scl/fi/mj5t3wk8bfo05pncfhqt4/Trakey-5-2-0.apk?rlkey=rq0qbtlio7aerl4wwyqsk86q3&st=tpok2orv&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-5-1-2-u.apk", "s": "47.04 MB", "u": "https://www.dropbox.com/scl/fi/81an9flyh47iqz99ww9kx/Trakey-5-1-2-u.apk?rlkey=34t3i9lz955g14cft88hag3q8&st=a1c0v0w4&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-5-1-2.apk", "s": "47.02 MB", "u": "https://www.dropbox.com/scl/fi/roko9p7wiwbxd59zksgt5/Trakey-5-1-2.apk?rlkey=adhgd9o7puzwg1xpommcvw0yh&st=ycvejoy3&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-5-0-1.apk", "s": "46.5 MB", "u": "https://www.dropbox.com/scl/fi/m5ocmusb11kj8itl07r2c/Trakey-5-0-1.apk?rlkey=yrmal6362tzsl9tz37an7qija&st=ovegstmp&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-4-2-4.apk", "s": "40.58 MB", "u": "https://www.dropbox.com/scl/fi/q9ewkum366d5r9dx38omy/Trakey-4-2-4.apk?rlkey=0zo9oiqfvgnyznvxpdom3dus3&st=sz5mszgb&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-3-4-3.apk", "s": "40.58 MB", "u": "https://www.dropbox.com/scl/fi/huxdbgnfpvt8b63a0t49l/Trakey-3-4-3.apk?rlkey=bx3ioi26luapsvm3ba8skdkr2&st=2qze9ndx&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-3-2-3.apk", "s": "40.42 MB", "u": "https://www.dropbox.com/scl/fi/1n1t30vnc090f8c1k7iy4/Trakey-3-2-3.apk?rlkey=zv15f1dr72w4y06lgxs57apdp&st=zn8fmaft&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-2-4-3.apk", "s": "40.29 MB", "u": "https://www.dropbox.com/scl/fi/2e9qw7v1ryx3yeqjtcy9n/Trakey-2-4-3.apk?rlkey=e5kie45n0h070ze6r6s4fu440&st=og8y8ith&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-2-2-3.apk", "s": "38.17 MB", "u": "https://www.dropbox.com/scl/fi/sontw0prnxfx5hkosnohb/Trakey-2-2-3.apk?rlkey=u5dmzrh2mffxzhletnpmkw6lv&st=h0ynzb2v&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-2-1-3.apk", "s": "37.6 MB", "u": "https://www.dropbox.com/scl/fi/z9acveplu6lw9dqny7knf/Trakey-2-1-3.apk?rlkey=z3ofmysq5pgygzvez0851418j&st=yji1qp8c&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-2-1-1.apk", "s": "37.22 MB", "u": "https://www.dropbox.com/scl/fi/l6zsx9ohecleci7ii4qiu/Trakey-2-1-1.apk?rlkey=9rfdxk43jp1tq9rx541lb4ggb&st=5376bw40&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-2-1-0-first-app.apk", "s": "16.06 MB", "u": "https://www.dropbox.com/scl/fi/zuu71lmqlz44besgkqurv/Trakey-2-1-0-first-app.apk?rlkey=3r0thfdrob1tbvxbe7lfr76go&st=7fveiu0q&dl=0"},
{"g": "App installers (APK)", "f": "trakey-2-0-1.apk", "s": "37.2 MB", "u": "https://www.dropbox.com/scl/fi/lpdlf72doxdwgeguc059y/trakey-2-0-1.apk?rlkey=2e1vy19sp4y1zq18eefdzns42&st=gc7caiia&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-1-1-first-public-released.apk", "s": "65.98 MB", "u": "https://www.dropbox.com/scl/fi/f7sn0qiufc5ba45yovjf0/Trakey-1-1-first-public-released.apk?rlkey=iqsvffuf557ziukdwppzxc16o&st=lx4cx1e2&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-0.1-first-public.apk", "s": "65.98 MB", "u": "https://www.dropbox.com/scl/fi/3s0r9dhzhff2mremrt0kf/Trakey-0.1-first-public.apk?rlkey=fcrzhxwxkltkny1ahmhaqde1p&st=te5lmhsc&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-first-use-ai.apk", "s": "65.98 MB", "u": "https://www.dropbox.com/scl/fi/4u5nio1hzfe8dov9r7v57/Trakey-first-use-ai.apk?rlkey=b8lyu97rd31hl76fjp4h1chvl&st=2sxohq8s&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-05mb.apk", "s": "5.6 MB", "u": "https://www.dropbox.com/scl/fi/inyolqlr1v0zaj6aqqlge/Trakey-05mb.apk?rlkey=2f74enzgzgolasqqv18i4qsdl&st=t6ziwqfz&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-17mb.apk", "s": "16.92 MB", "u": "https://www.dropbox.com/scl/fi/90ieoqmyrubsyit3qg9jr/Trakey-17mb.apk?rlkey=btzf4i57g9fibzpcjw4cc9nii&st=zeyw79mu&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-20mb.apk", "s": "20.32 MB", "u": "https://www.dropbox.com/scl/fi/2m7ndoupn6xhw9n3haohw/Trakey-20mb.apk?rlkey=aawki6dnx2t82jttto623kw6q&st=qn1eh0j0&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-37mb.apk", "s": "37.12 MB", "u": "https://www.dropbox.com/scl/fi/z8k6ozdei2noo95n1p667/Trakey-37mb.apk?rlkey=91816tgz10ivfxygdmky17uzj&st=5xl16q6e&dl=0"},
{"g": "App installers (APK)", "f": "Trakey-62mb.apk", "s": "62.05 MB", "u": "https://www.dropbox.com/scl/fi/93jma1wdohsf5mlp6dyau/Trakey-62mb.apk?rlkey=1eauzqlsc3ouy8x4vsbzollcq&st=gimdebc9&dl=0"},{"g": "Maniaxe", "f": "Railpace.zip", "s": "2.1 MB", "u": "https://drive.google.com/file/d/1rORb5Wt-VpTa5dcHkVIFbeUkDJT_qLT-/view?usp=sharing"},{"g": "DayBox", "f": "DayBox-logo.png", "s": "678 KB", "u": "https://drive.google.com/file/d/1Y2jhNZw7NZF3WyLdMyXg2RArSGX_OsuK/view?usp=drive_link"},{"g": "Maniaxe", "f": "MNX-DBX-7212.zip", "s": "7.3 MB", "u": "https://drive.google.com/file/d/1B_yO1FF4PElNC6DzkaFqqGyyJ-NkZSTY/view?usp=sharing"},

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
                    <Button size="sm" icon="copy" onClick={() => copy(f.f.endsWith(".apk") ? direct(f.u) : f.u, "Link copied")}>Copy</Button>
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

import { ImageResponse } from "next/og";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cleanCode, getInviter } from "@/lib/server/invite";
import { INVITE } from "@/lib/share/invite";

// 1200x630 personal invitation: the inviter's real photo + the Anaija mark, name, headline, slogan.
// Rendered once, compressed to JPEG, cached hard. Optional: put Inter-Bold.ttf in assets/og/ for a bolder face.

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

async function avatarData(url: string | null): Promise<string | null> {
  if (!url || !/^https:\/\//i.test(url)) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 8_000_000) return null;
    const out = await sharp(buf).rotate().resize(360, 360, { fit: "cover" }).jpeg({ quality: 84 }).toBuffer();
    return `data:image/jpeg;base64,${out.toString("base64")}`;
  } catch {
    return null;
  }
}

async function boldFont(): Promise<Buffer | null> {
  try {
    return await readFile(path.join(process.cwd(), "assets", "og", "Inter-Bold.ttf"));
  } catch {
    return null;
  }
}

// The Anaija mark (same paths as components/ui/app-logo.tsx).
const MARK = [
  "M 716.066 431.439 C 735.458 428.021 777.101 433.817 796.768 438.827 C 813.838 443.134 830.349 449.415 845.966 457.543 C 859.223 464.591 872.667 473.302 885.624 481.088 L 964.909 528.957 L 1181.02 659.3 L 1367.76 772.048 C 1400.01 791.441 1446.31 816.724 1475.27 838.188 C 1499.24 855.915 1519.39 878.305 1534.49 904.013 C 1568.03 960.981 1576.03 1034.48 1559.25 1098.12 C 1548.9 1138.95 1527.67 1176.2 1497.82 1205.91 C 1460.51 1243.01 1381.24 1284.47 1334.06 1312.27 L 1132.39 1431.59 C 1062.8 1471.65 994.837 1513.97 925.476 1554.27 C 895.054 1571.94 854.104 1599.21 822.63 1612.52 C 800.463 1621.82 776.953 1627.52 752.989 1629.4 C 614.684 1640.45 491.63 1545.1 482.14 1404.63 C 480.63 1382.27 480.954 1360.61 480.95 1338.24 L 480.852 1247.88 L 480.823 949.474 L 480.697 777.543 C 480.442 736.069 478.504 675.269 485.313 635.773 C 493.128 591.908 512.416 550.894 541.217 516.897 C 585.817 465.222 648.319 436.122 716.066 431.439 z M 1122.23 1330.38 L 1336.93 1203.17 C 1362.01 1188.1 1405.6 1165.68 1425.48 1146.98 C 1447.16 1126.74 1462.57 1100.71 1469.89 1071.97 C 1480.47 1030.97 1474.36 987.446 1452.88 950.952 C 1442.8 933.876 1429.23 919.115 1413.07 907.63 C 1392.32 892.699 1349.11 868.268 1326.4 854.645 L 1160.8 755.281 L 923.978 612.645 L 853.055 569.968 C 839.367 561.67 824.131 551.751 810.143 544.299 C 798.035 537.807 785.174 532.829 771.851 529.477 C 756.608 525.719 740.875 524.346 725.211 525.406 C 676.884 530.18 641.775 545.844 610.426 584.364 C 594.228 604.309 583.724 628.263 580.026 653.689 C 574.969 689.913 576.955 757.077 576.982 795.701 L 577.008 1034.97 L 576.994 1279.26 L 576.92 1353.37 C 576.898 1370.25 576.379 1388.52 578.191 1405.21 C 582.495 1444.85 602.669 1479.15 633.725 1503.87 C 665.422 1529.58 706.121 1541.47 746.673 1536.88 C 785.424 1532.21 809.781 1515.42 842.391 1496.09 L 914.009 1453.54 L 1122.23 1330.38 z",
  "M 779.14 659.353 C 810.451 656.217 846.233 675.749 871.939 691.453 C 894.455 705.209 917.041 718.917 939.63 732.567 L 1092.52 824.348 L 1216.29 898.413 C 1249.16 918.057 1298.55 942.183 1318.15 974.873 C 1333.58 1000.55 1338.09 1031.33 1330.66 1060.35 C 1322.39 1092.29 1304.25 1113.13 1276.64 1130.23 C 1254.33 1144.06 1231.51 1157.06 1208.86 1170.28 L 1078.05 1246.9 C 1029.9 1276.88 979.475 1305.4 930.606 1334.36 C 898.177 1352.94 866.704 1373.43 833.449 1390.47 C 768.869 1423.56 687.039 1384.7 677.995 1311.03 C 673.727 1276.27 675.762 1241.24 675.895 1206.26 L 676.035 1038.62 L 675.93 857.679 C 675.883 824.969 674.771 791.011 677.287 758.584 C 680.373 718.832 707.138 681.454 744.579 667.317 C 756.473 662.825 766.593 661.046 779.14 659.353 z M 1049.05 1176.78 L 1140.96 1122.61 C 1171.01 1104.85 1214.55 1086.24 1224.18 1050.02 C 1228.84 1031.84 1226.06 1012.55 1216.46 996.427 C 1203.64 975.048 1147.57 945.377 1123.5 930.93 L 1002.49 858.392 L 894.073 793.268 C 880.256 785.038 841.062 760.157 827.489 756.817 C 821.95 755.491 816.244 754.996 810.559 755.346 C 782.407 760.017 765.984 775.911 764.909 805.067 C 763.578 841.164 763.976 877.087 763.972 913.195 L 763.983 1106.85 L 764.016 1215.23 C 764.029 1244.93 757.726 1281.75 786.558 1299.61 C 815.363 1317.45 842.468 1299.82 867.797 1284.12 C 927.249 1247.27 989.539 1213.39 1049.05 1176.78 z",
  "M 888.449 906.234 C 892.677 906.007 896.949 905.689 901.123 906.596 C 915.456 909.713 996.032 960.731 1013.97 971.5 C 1032.82 982.818 1053.4 993.313 1071.21 1006.16 C 1075.48 1009.24 1078.94 1012.9 1081.62 1017.44 C 1085.53 1024.07 1087.19 1031.68 1085.01 1039.17 C 1083.05 1045.9 1078.64 1051.42 1073.53 1056.06 C 1059.76 1068.58 1019.76 1089.17 1001.48 1099.84 C 984.281 1110.29 966.99 1120.6 949.615 1130.77 C 931.235 1141.63 901.891 1163.73 880.551 1154.28 C 875.004 1151.83 866.195 1144.13 865.04 1137.92 C 857.848 1099.26 864.17 1057.56 862.07 1018.25 C 862.594 992.813 860.801 967.053 862.021 941.662 C 862.972 921.857 870.562 912.284 888.449 906.234 z",
];

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const c = cleanCode(code);
  const inviter = c ? await getInviter(c) : null;
  const name = inviter ? (inviter.name ?? inviter.username ?? null) : null;
  const [avatar, font] = await Promise.all([avatarData(inviter?.avatar ?? null), boldFont()]);

  const ff = font ? { fontFamily: "Inter" } : {};
  const fw = font ? 700 : 400;
  const title = name ? `${clip(name, 26)} invited you to Anaija.` : INVITE.fallbackTitle;
  const ring = "6px solid #ffffff";

  const png = await new ImageResponse(
    (
      <div style={{ width: 1200, height: 630, display: "flex", position: "relative", color: "#fff", backgroundImage: "linear-gradient(135deg,#17152A 0%,#2B2370 55%,#4B3CC4 100%)", fontWeight: fw, ...ff }}>
        <div style={{ position: "absolute", right: -160, top: -180, width: 640, height: 640, borderRadius: 320, display: "flex", backgroundImage: "radial-gradient(circle, rgba(138,120,255,0.55) 0%, rgba(138,120,255,0) 70%)" }} />
        <div style={{ position: "absolute", left: -140, bottom: -240, width: 560, height: 560, borderRadius: 280, display: "flex", backgroundImage: "radial-gradient(circle, rgba(41,157,206,0.38) 0%, rgba(41,157,206,0) 70%)" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: "60px 80px" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            {name && (
              <div style={{ display: "flex", width: 176, height: 176, borderRadius: 88, border: ring, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundImage: "linear-gradient(135deg,#6652D8,#8A78FF)" }}>
                {avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatar} width={164} height={164} alt="" style={{ width: 164, height: 164, objectFit: "cover" }} />
                ) : (
                  <div style={{ display: "flex", fontSize: 78 }}>{name.trim().charAt(0).toUpperCase() || "A"}</div>
                )}
              </div>
            )}
            <div style={{ display: "flex", width: 176, height: 176, borderRadius: 88, border: ring, alignItems: "center", justifyContent: "center", background: "#17152A", marginLeft: name ? -40 : 0 }}>
              <svg xmlns="http://www.w3.org/2000/svg" width={86} height={95} viewBox="460 410 1136 1250">
                {MARK.map((d, i) => <path key={i} d={d} fill="#FFD84D" />)}
              </svg>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 60, lineHeight: 1.1 }}>{title}</div>
            <div style={{ display: "flex", marginTop: 18, fontSize: 38, color: "#C9C1FF" }}>{INVITE.headline}</div>
            <div style={{ display: "flex", marginTop: 12, fontSize: 26, color: "rgba(255,255,255,0.72)" }}>{INVITE.support}</div>
          </div>
          <div style={{ display: "flex" }}>
            <div style={{ display: "flex", fontSize: 28, padding: "12px 28px", borderRadius: 999, background: "rgba(255,255,255,0.14)" }}>{INVITE.slogan}</div>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, ...(font ? { fonts: [{ name: "Inter", data: font, weight: 700 as const, style: "normal" as const }] } : {}) },
  ).arrayBuffer();

  const out = await sharp(Buffer.from(png)).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(out), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": inviter === undefined
        ? "public, max-age=60, s-maxage=60"
        : "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}

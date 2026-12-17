import {h,Fragment} from "../../i18n";
import { useEffect, useRef, useState } from "react";
import {
  Images,
  FolderOpen,
  Film,
  Camera,
  Link2,
  Database,
  PackageOpen,
  CloudUpload,
  Search,
} from "lucide-react";
import { Btn, Seg } from "../../components/ui";
import { fileItems, urlItem, type Item } from "../../models/importModel";
import { dataset } from "../../utils/dataset";

type Actions = {
  send: (items: Item[], label?: string) => void;
  alert: (s: string) => void;
};
const names = [
  "本机图片",
  "文件夹",
  "视频抽帧",
  "摄像头",
  "图片直链",
  "对象存储",
  "数据集回导",
];
const subtitles = [
  "多选或拖拽",
  "整目录递归",
  "按间隔抽帧",
  "抓取当前帧",
  "远程 URL",
  "数据源浏览",
  "重新导入导出包",
];
const icons = [Images, FolderOpen, Film, Camera, Link2, Database, PackageOpen];
const tips = [
  [
    "拖拽图片到此处，或点击选择",
    "支持多选与 JPG / PNG / WEBP / BMP，单张直接写入当前批次。",
  ],
  ["选择整个文件夹", "包含子目录，只取图片文件；文件名会保留相对路径信息。"],
  [
    "把导出的 dataset.zip 拖到这里，或点击选择",
    "支持本平台导出的数据集包，也支持旧版平台的「导出数据集」包（含/不含 JSON）。最大 8.0 GB。",
  ],
];
function Drop({ index, send, alert }: Actions & { index: number }) {
  const [over, hover] = useState(false),
    [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement | null>(null),
    alive = useRef(true);
  const zip = index === 6,
    folder = index === 1,
    Icon = icons[index],
    [title, tip] = tips[zip ? 2 : index];
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  async function receive(files: File[]) {
    if (!files.length || busy) return;
    setBusy(true);
    try {
      if (zip && files.length !== 1) throw Error("请每次选择一个数据集包。");
      const items = zip ? await dataset(files[0]) : fileItems(files, folder);
      if (!items.length)
        throw Error("未找到图片，请点击选择包含图片的文件夹。");
      if (alive.current) send(items);
    } catch (e) {
      if (alive.current) alert((e as Error).message);
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  return (
    <div className="drop">
      <input
        type="file"
        hidden
        ref={(el) => {
          if (folder) el?.setAttribute("webkitdirectory", "");
          input.current = el;
        }}
        accept={zip ? ".zip" : ".jpg,.jpeg,.png,.webp,.bmp"}
        multiple={!zip}
        onChange={(e) => {
          receive(Array.from(e.target.files || []));
          e.target.value = "";
        }}
      />
      <button
        type="button"
        className={"empty pick" + (over ? " selected" : "")}
        disabled={busy}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          hover(true);
        }}
        onDragLeave={() => hover(false)}
        onDrop={(e) => {
          e.preventDefault();
          hover(false);
          receive(Array.from(e.dataTransfer.files));
        }}
      >
        <span>
          <Icon size={22} />
        </span>
        <strong>{busy ? "正在读取目录…" : title}</strong>
        <small>{tip}</small>
      </button>
    </div>
  );
}
function VideoPanel({ send, alert }: Actions) {
  const [video, set] = useState<File>(),
    [interval, step] = useState("1"),
    [max, limit] = useState("300"),
    [duration, time] = useState(0);
  useEffect(() => {
    if (!video) return;
    const player = document.createElement("video"),
      url = URL.createObjectURL(video);
    player.preload = "metadata";
    player.onloadedmetadata = () =>
      time(Number.isFinite(player.duration) ? player.duration : -1);
    player.onerror = () => time(-1);
    player.src = url;
    return () => {
      player.onerror = player.onloadedmetadata = null;
      player.removeAttribute("src");
      player.load();
      URL.revokeObjectURL(url);
    };
  }, [video]);
  function extract() {
    if (!video) return;
    if (!(+interval > 0 && Number.isInteger(+max) && +max > 0 && +max <= 10000))
      return alert("请输入正数间隔和 1 至 10000 的整数帧数。");
    if (!duration) return alert("视频信息读取中，请稍后重试。");
    if (duration < 0)
      return alert("无法读取视频时长，请选择浏览器支持的视频文件。");
    const count = Math.min(+max, Math.ceil(duration / +interval));
    send(
      Array.from({ length: count }, (_, i) => ({
        name: video.name + " · " + (i * +interval).toFixed(2) + " 秒",
        key: [
          "frame",
          video.name,
          video.size,
          video.lastModified,
          (i * +interval).toFixed(5),
        ].join(":"),
      })),
    );
  }
  return (
    <>
      <div className="grid3">
        <label>
          视频文件
          <input
            type="file"
            accept="video/*,.mkv,.avi,.mov"
            onChange={(e) => {
              time(0);
              set(e.target.files?.[0]);
            }}
          />
        </label>
        <label>
          抽帧间隔（秒）
          <input
            type="number"
            min="0.01"
            step="any"
            value={interval}
            onChange={(e) => step(e.target.value)}
          />
        </label>
        <label>
          最多导入帧数
          <input
            type="number"
            min="1"
            max="10000"
            value={max}
            onChange={(e) => limit(e.target.value)}
          />
        </label>
      </div>
      <div className="between">
        <small>
          {duration > 0
            ? "视频时长 " + duration.toFixed(2) + " 秒。"
            : duration < 0
              ? "视频格式不受支持。"
              : ""}
          离线按时长模拟抽帧，长视频可调大间隔以减少重复帧。
        </small>
        <Btn icon={Film} cls="primary" on={extract} disabled={!video}>
          抽帧并导入
        </Btn>
      </div>
    </>
  );
}
function Direct({ send, alert }: Actions) {
  const [url, set] = useState(""),
    [type, change] = useState("普通图片");
  return (
    <>
      <div className="grid2">
        <label>
          图片直链
          <input
            placeholder="https://example.com/image.jpg"
            value={url}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <label>
          来源类型
          <select value={type} onChange={(e) => change(e.target.value)}>
            <option>普通图片</option>
            <option>视频帧</option>
          </select>
        </label>
      </div>
      <div className="between">
        <small>也适用于对象存储预签名地址。离线模拟，不下载远程图片。</small>
        <Btn
          cls="primary"
          icon={CloudUpload}
          disabled={!url.trim()}
          on={() => {
            let item;
            try {
              item = urlItem(url, type);
            } catch {
              return alert("请输入有效的 HTTP 或 HTTPS 图片直链。");
            }
            send([item], "图片直链 · " + type);
          }}
        >
          下载并导入
        </Btn>
      </div>
    </>
  );
}
function CameraPanel({ send, alert }: Actions) {
  const [protocol, set] = useState(0),
    [address, edit] = useState(""),
    [timeout, wait] = useState("30"),
    [channel, change] = useState("");
  const methods = ["RTSP 视频流", "示例平台（旧版协议）"];
  function grab() {
    if (!Number.isFinite(+timeout) || +timeout <= 0)
      return alert("请填写有效的取帧超时秒数。");
    if (!protocol && !/^rtsps?:\/\/[^\s/]+/i.test(address.trim()))
      return alert("请填写有效的 RTSP 视频流地址。");
    const now = Date.now();
    send(
      [{ name: "snapshot_" + now + ".jpg", key: "capture:" + now }],
      methods[protocol],
    );
  }
  return (
    <>
      <div role="group" aria-label="摄像头接入方式" className="row">
        <Seg
          list={methods}
          index={protocol}
          set={(i) => {
            if (protocol !== i) {
              set(i);
              edit("");
              change("");
            }
          }}
        />
      </div>
      <div className={protocol ? "grid3" : "grid2"}>
        <label>
          {protocol ? "平台地址" : "视频流地址"}
          <input
            value={address}
            onChange={(e) => edit(e.target.value)}
            autoComplete="off"
            placeholder={
              protocol
                ? "请输入模拟平台地址"
                : "rtsp://demo.invalid/stream"
            }
          />
        </label>
        {!!protocol && (
          <label>
            摄像头编号
            <input
              placeholder="请输入模拟编号"
              value={channel}
              onChange={(e) => change(e.target.value)}
            />
          </label>
        )}
        <label>
          取帧超时（秒）
          <input
            type="number"
            min="1"
            value={timeout}
            onChange={(e) => wait(e.target.value)}
          />
        </label>
      </div>
      <div className="between">
        <small>
          仅使用示例地址模拟抓帧，不连接设备，地址不写入批次元数据。
        </small>
        <Btn
          on={grab}
          icon={Camera}
          cls="primary"
          disabled={!address.trim() || (!!protocol && !channel.trim())}
        >
          抓取一帧
        </Btn>
      </div>
    </>
  );
}
const stores: string[] = [];
const demoKeys = [
  "images/2026/road_001.jpg",
  "images/2026/road_002.jpg",
  "images/2026/inspection_003.png",
  "images/2025/site.jpg",
  "frames/frame_001.jpg",
];
function Storage({ send, alert }: Actions) {
  const [selected, pick] = useState(stores[0] || ""),
    [prefix, edit] = useState(""),
    [show, expand] = useState(!stores.length);
  const [results, list] = useState<string[]>(),
    [chosen, check] = useState<string[]>([]);
  const [fields, update] = useState(["", "", "9001", "", "", ""]);
  const [secure, https] = useState(false);
  const reset = () => {
    check([]);
    list(undefined);
  };
  const save = () => {
    const [name, host, port] = fields.map((f) => f.trim());
    if (stores.includes(name)) return alert("数据源名称已存在。");
    if (!Number.isInteger(+port) || +port < 1 || +port > 65535)
      return alert("端口范围为 1 至 65535。");
    try {
      const u = new URL(
        (secure ? "https://" : "http://") + host.replace(/^https?:\/\//i, ""),
      );
      if (!u.hostname || u.username || u.password) throw Error();
    } catch {
      return alert("请检查 Endpoint 地址。");
    }
    stores.push(name);
    pick(name);
    reset();
    expand(false);
    edit("");
    update(["", "", "9001", "", "", ""]);
    https(false);
    alert("已添加模拟数据源，仅在本次演示中保留名称。");
  };
  return (
    <>
      <div className="storageRow">
        <label>
          数据源
          <select
            value={selected}
            onChange={(e) => {
              pick(e.target.value);
              reset();
            }}
          >
            <option value="" disabled>
              请选择数据源
            </option>
            {stores.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          目录前缀
          <input
            value={prefix}
            onChange={(e) => {
              edit(e.target.value);
              reset();
            }}
            placeholder="例如 images/2026"
          />
        </label>
        <Btn
          icon={Search}
          disabled={!selected}
          on={() => {
            check([]);
            list(
              demoKeys.filter((k) =>
                k.startsWith(prefix.trim().replace(/^\/+/, "")),
              ),
            );
          }}
        >
          浏览对象
        </Btn>
        <Btn
          disabled={!selected}
          on={() => alert("模拟连接成功 · " + selected)}
        >
          测试连接
        </Btn>
        <Btn on={() => expand(!show)}>{show ? "收起" : "展开"} S3 配置</Btn>
      </div>
      {show && (
        <>
          <div className="grid3">
            {[
              "名称",
              "Endpoint",
              "端口",
              "Access Key",
              "Secret Key",
              "Bucket",
            ].map((label, i) => (
              <label key={label}>
                {label}
                <input
                  type={i === 2 ? "number" : i === 4 ? "password" : "text"}
                  autoComplete={i === 4 ? "new-password" : "off"}
                  value={fields[i]}
                  placeholder={
                    [
                      "例如：本地 RustFS",
                      "例如 http://host",
                      "",
                      "仅填模拟值",
                      "仅填模拟值",
                      "annotation-data",
                    ][i]
                  }
                  onChange={(e) =>
                    update(fields.map((x, n) => (n === i ? e.target.value : x)))
                  }
                />
              </label>
            ))}
          </div>
          <label className="row">
            <input
              type="checkbox"
              checked={secure}
              onChange={(e) => https(e.target.checked)}
            />
            使用 HTTPS（S3 兼容存储通常关闭）
          </label>
          <div className="between">
            <small>
              支持 RustFS / MinIO / AWS S3。仅作离线演示，请勿输入真实密钥。
            </small>
            <Btn disabled={fields.some((x) => !x.trim())} on={save}>
              保存 S3 存储
            </Btn>
          </div>
        </>
      )}
      <div className="objects stack">
        {!results ? (
          <small>选择数据源和前缀后点击「浏览对象」。</small>
        ) : !results.length ? (
          <small>未找到匹配对象，请清空前缀后重新浏览。</small>
        ) : (
          results.map((key) => (
            <label key={key} className="row">
              <input
                type="checkbox"
                checked={chosen.includes(key)}
                onChange={(e) =>
                  check(
                    e.target.checked
                      ? [...chosen, key]
                      : chosen.filter((x) => x !== key),
                  )
                }
              />
              {key}
            </label>
          ))
        )}
      </div>
      <div className="between">
        <small>已选 {chosen.length} 个对象</small>
        <Btn
          cls="primary"
          icon={CloudUpload}
          disabled={!chosen.length}
          on={() =>
            send(
              chosen.map((name) => ({
                name,
                key: "store:" + selected + "/" + name,
              })),
            )
          }
        >
          导入选中对象
        </Btn>
      </div>
    </>
  );
}
export function ImportSources({ send, alert }: Actions) {
  const [index, choose] = useState(0);
  const Panel = [Drop, Drop, VideoPanel, CameraPanel, Direct, Storage, Drop][
    index
  ];
  const actions = {
    send: (items: Item[], label = names[index]) => send(items, label),
    alert,
  };
  return (
    <>
      <div className="sources" role="tablist" aria-label="导入来源">
        {icons.map((Icon, i) => (
          <button
            type="button"
            role="tab"
            aria-selected={index === i}
            key={i}
            className={index === i ? "selected" : ""}
            onClick={() => choose(i)}
          >
            <span>
              <Icon size={15} />
            </span>
            <b>{names[i]}</b>
            <small>{subtitles[i]}</small>
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        aria-label={names[index]}
        className={Panel === Drop ? "" : "sourceForm stack"}
      >
        <Panel key={index} {...actions} index={index} />
      </div>
    </>
  );
}

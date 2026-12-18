import { taskImage } from "../models/annotation";
import { h, Fragment } from "../i18n";
import { useState, useEffect, useMemo } from "react";
import { getTrash } from "../models/catalogStore";
import {
  download,
  ResultDialog,
  statsCSV,
  useResultNotice,
} from "../components/resultActions";
import { Head, Btn, Find, Seg } from "../components/ui";
import {
  Download,
  CircleAlert,
  Camera,
  Plane,
  Smartphone,
  CircleCheck,
  ScanEye,
  Server,
  RefreshCw,
} from "lucide-react";
import { summary, devices } from "../models/production";
import { fmt } from "../models/trainingModel";
export function Stats() {
  const { notify, message } = useResultNotice();
  const [revision, refresh] = useState(0);
  const {
    totals,
    images,
    instances,
    pending,
    done,
    total,
    details,
    rate: percent,
  } = useMemo(() => summary(), [revision]);
  const [sample, showSample] = useState<(typeof details)[number] | null>(null);
  const [image, showImage] = useState(1);
  let [device, choose] = useState(0),
    [type, set] = useState(0),
    [word, search] = useState(""),
    [sort, order] = useState(1);
  const example = sample?.examples[image - 1];
  let list = details
    .filter(
      (x) =>
        (!device || device === x.d + 1) &&
        (!type || x.type === type) &&
        x.name.toLowerCase().includes(word.toLowerCase().trim()),
    )
    .sort(
      (a, b) =>
        Math.sign(sort) *
        (Math.abs(sort) === 1 ? b.count - a.count : b.images - a.images),
    );
  function exportCSV() {
    if (!list.length) return notify("没有可导出的明细，请调整筛选条件。");
    const date = new Date();
    const stamp = [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((n) => String(n).padStart(2, "0"))
      .join("-");
    try {
      download(
        "标注成果统计_" +
          (devices[device - 1] || "全部端") +
          "_" +
          stamp +
          ".csv",
        statsCSV(list, devices),
      );
      notify("已生成 CSV，共 " + list.length + " 条明细。");
    } catch {
      notify("无法生成 CSV，请重试。");
    }
  }
  return (
    <>
      <Head
        title="标注成果统计"
        sub="按端（无人机 / 手机 / 摄像头）汇总数据总量、已标注数量，并统计各端标签的实例标注成果"
      >
        <Btn
          icon={RefreshCw}
          on={() => {
            refresh(revision + 1);
            notify("刷新数据");
          }}
        >
          刷新数据
        </Btn>
        <Btn cls="primary" icon={Download} on={exportCSV}>
          导出 CSV
        </Btn>
      </Head>
      <div className="row notice">
        <CircleAlert size={16} />
        仅统计当前批次中心内的素材。 当前回收站中有 {getTrash().length} 个批次。
      </div>
      <div className="grid4 stats">
        {["数据总量", "已标注数量", "整体标注率", "标签实例总数"].map(
          (x, i) => (
            <div
              className="panel"
              key={i}
              style={
                {
                  "--stripe": ["#386afb", "#16a34a", "#f59e0b", "#14a38e"][i],
                } as React.CSSProperties
              }
            >
              <span className="dot">{x}</span>
              <strong>
                {
                  [
                    fmt(total),
                    fmt(done),
                    percent(done, total),
                    fmt(instances.reduce((a, b) => a + b, 0)),
                  ][i]
                }
                {i !== 2 && <small> {i === 3 ? "个" : "张"}</small>}
              </strong>
              <p>
                {
                  [
                    <>已导入图像 · 未配置 {totals[3]} 张</>,
                    <>
                      审核通过 <b className="green">{fmt(done - pending)} 张</b>{" "}
                      · 待审核 {pending} 张
                    </>,
                    <>未标注 {fmt(total - done)} 张</>,
                    <>
                      覆盖{" "}
                      <b className="green">
                        {new Set(details.map((x) => x.name)).size}
                      </b>{" "}
                      个标签项
                    </>,
                  ][i]
                }
              </p>
            </div>
          ),
        )}
      </div>
      <div className="grid3 devices">
        {[Camera, Plane, Smartphone].map((Icon, i) => {
          let c = ["#0d9c89", "#2563eb", "#f59e0b"][i],
            rate = percent(images[i], totals[i]);
          return (
            <button
              key={i}
              className={"card " + (device === i + 1 ? "selected" : "")}
              onClick={() => choose(device === i + 1 ? 0 : i + 1)}
            >
              <div className="row">
                <span style={{ background: c + "15", color: c }}>
                  <Icon size={18} />
                </span>
                <b>{devices[i]}</b>
              </div>
              <strong>
                {fmt(instances[i])} <small>标签实例（个）</small>
              </strong>
              <div className="bar">
                <i style={{ width: rate, background: c }} />
              </div>
              <div className="between">
                标注进度 {rate}
                <span>
                  素材 <b>{fmt(totals[i])}</b> 张 · 已标注 {fmt(images[i])} 张
                </span>
              </div>
            </button>
          );
        })}
      </div>
      <div className="card detail">
        <div className="between">
          <h2>各端标签标注明细</h2>
          <span>
            <i /> 检测框 bbox　 <i /> 分割 mask
          </span>
        </div>
        <small>每个标签的实例数、覆盖图片数与标注类型</small>
        <div className="row">
          <Seg
            list={["全部端", ...devices.slice(0, 3)]}
            index={device}
            set={choose}
          />
          <Find
            width={220}
            placeholder="搜索标签名称 / 英文名"
            value={word}
            set={search}
          />
          <Seg list={["全部类型", "检测框", "分割"]} index={type} set={set} />
          <small className="right">
            {list.length} 个标签 · {fmt(list.reduce((s, x) => s + x.count, 0))}{" "}
            个实例
          </small>
        </div>
        <div style={{ maxHeight: 560, overflow: "auto" }}>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>标签名称</th>
                <th>标注类型</th>
                {["实例数量", "覆盖图片数"].map((x, i) => (
                  <th key={i}>
                    <button
                      onClick={() => order(sort === i + 1 ? -sort : i + 1)}
                    >
                      {x}　{sort === i + 1 ? "▼" : sort === -i - 1 ? "▲" : "↕"}
                    </button>
                  </th>
                ))}
                <th>查看图片</th>
              </tr>
            </thead>
            <tbody>
              {!list.length && (
                <tr>
                  <td colSpan={6} className="emptyStats">
                    没有匹配的标签，请调整筛选条件。
                  </td>
                </tr>
              )}
              {list.map((x, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>
                    {x.name}
                    <br />
                    <small>{devices[x.d]}</small>
                  </td>
                  <td>{x.type === 1 ? "检测框 bbox" : "分割 mask"}</td>
                  <td>{fmt(x.count)}</td>
                  <td>{fmt(x.images)}</td>
                  <td>
                    <Btn
                      cls="sm"
                      disabled={!x.images}
                      on={() => {
                        showImage(1);
                        showSample(x);
                      }}
                    >
                      查看
                    </Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint">
          统计口径　数据总量：项目内已导入的图像 /
          视频抽帧总数（含未标注）　已标注：人工提交或审核通过的图片数，预标注不计入　标签实例：bbox
          每个检测框计 1 个实例，mask 每个封闭多边形计 1 个实例
        </p>
      </div>
      {sample && (
        <ResultDialog title="查看图片" close={() => showSample(null)}>
          <div className="row">
            <b>{sample.name}</b>
            <span className="chip">{devices[sample.d]}</span>
            <span className="chip blue">
              {sample.type === 1 ? "检测框 bbox" : "分割 mask"}
            </span>
            <small className="right">
              示意图　{image} / {sample.images}
            </small>
          </div>
          {example ? (
            <img style={{ width: "100%" }} src={taskImage(example)} />
          ) : (
            <div
              className="scene"
              style={{ backgroundPosition: image * 19 + "% center" }}
            >
              <div
                className="road"
                style={{
                  left: 12 + ((image * 23) % 60) + "%",
                  transform: "rotate(" + ((image % 3) * 8 - 7) + "deg)",
                }}
              />
              <span
                style={{
                  left: 14 + ((image * 23) % 60) + "%",
                  top: (image % 3) * 12 + 20 + "%",
                  borderRadius: sample.type === 2 ? "50%" : "0",
                  background: sample.type === 2 ? "#2895dd88" : "#0009",
                }}
              >
                {sample.name}
              </span>
            </div>
          )}
          <div className="row">
            <Btn on={() => showImage(image - 1)} disabled={image <= 1}>
              上一张
            </Btn>
            <Btn
              on={() => showImage(image + 1)}
              disabled={image >= sample.images}
            >
              下一张
            </Btn>
            <Btn cls="right primary" on={() => showSample(null)}>
              关闭
            </Btn>
          </div>
        </ResultDialog>
      )}
      {message}
    </>
  );
}
function Flag({ ok = false }) {
  return (
    <span className={"chip right " + (ok ? "green" : "amber")}>
      {ok ? "正常" : "异常"}
    </span>
  );
}
export function Health() {
  let [date, update] = useState(() => new Date());
  useEffect(() => {
    let timer = setInterval(() => {
      if (!document.hidden) update(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);
  const time = date.toLocaleString("zh-CN", { hour12: false }),
    num = 80 + (date.getSeconds() % 10);
  return (
    <>
      <Head
        title="系统健康"
        sub="模拟固定监控采集任务与预标数据的状态；页面每 30 秒自动刷新，可在后台标签页暂停。"
      >
        <small>更新于 {time}</small>
        <Btn icon={RefreshCw} on={() => update(new Date())}>
          刷新
        </Btn>
      </Head>
      <div className="grid4 health">
        {[Camera, CircleCheck, ScanEye, Server].map((Icon, i) => (
          <div key={i} className="panel">
            <div className="row">
              <Icon color="var(--blue)" size={15} />
              {["采集任务", "近 1 小时保存", "预标积压", "采集异常"][i]}
              <Flag ok={i === 2} />
            </div>
            <strong>
              {[120, num, 0, 12][i]}
              <small> {["/ 120", "张", "张", "项"][i]}</small>
            </strong>
            {
              [
                "运行中 / 全部任务 · 失败 0 · 暂停 0",
                "跳帧 34 · 失败尝试 124",
                "待预标素材 · 运行中任务 0 · 失败 0",
                "失败任务 0 · 2 小时无帧 12",
              ][i]
            }
          </div>
        ))}
      </div>
      <div className="healthGrid">
        <section className="card">
          <div className="row">
            <h2>固定监控采集</h2>
            <Flag />
          </div>
          <p className="hint">
            示例预览地址 → RTSP 中继 → 截帧 → 小模型识别 → 去重入库
          </p>
          <p>
            摄像头源 <b>360</b> / 360　　 唯一相机 <b>120</b>　　 最近事件{" "}
            <b>{time}</b>　　 采样间隔 <b>1 小时</b>
          </p>
          <table>
            <thead>
              <tr>
                <th>指标</th>
                <th>近 1 小时</th>
                <th>近 24 小时</th>
              </tr>
            </thead>
            <tbody>
              {["保存图片", "无目标跳帧", "失败尝试", "灰屏丢弃"].map(
                (x, i) => (
                  <tr key={x}>
                    <td>{x}</td>
                    <td>{[num, 34, "124", 28][i]}</td>
                    <td>{["1,922", "791", "2,410", "125"][i]}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
          <h3>24 小时高频错误</h3>
          {[
            "连续 10 秒未取得图片帧，请检查摄像头、流格式和中继；relay exit=running; ffmpeg exit=running",
            ...Array.from(
              { length: 4 },
              (_, i) =>
                "failed to obtain preview URL: Camera not found. cameraIndexCode not found, cameraIndexCode=DEMO0" +
                i,
            ),
          ].map((x, i) => (
            <div className="ell" key={i}>
              <code style={{ color: "var(--bad)" }}>{i ? 39 : "796"}　</code>
              {x}
            </div>
          ))}
        </section>
        <section className="card">
          <div className="row">
            <h2>预标数据</h2>
            <Flag ok />
          </div>
          <p className="hint">批次标签变更触发的增量预标任务与待预标素材</p>
          <p>
            运行模式 <b>启用</b>　　 预标服务 <b>可达</b>　　 探测结果{" "}
            <b>模拟服务 · HTTP 200</b>
          </p>
          <div className="grid4 mini">
            {["待预标", "未标注", "受阻", "素材总量"].map((x, i) => (
              <div key={i}>
                {x}
                <strong>{[0, "3,200", 5, "12,000"][i]}</strong>
              </div>
            ))}
          </div>
          <p>
            任务：待处理 <b>0</b>　　 运行中 <b>0</b>　　 失败 <b>0</b>　　
            已完成 <b>1</b>
          </p>
          <div className="row quiet">
            <CircleCheck size={14} color="var(--ok)" />
            当前没有待处理或运行中的预标任务
          </div>
        </section>
      </div>
    </>
  );
}

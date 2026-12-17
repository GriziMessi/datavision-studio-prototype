import {h,Fragment} from "../../i18n";
import { ArrowUpToLine, Clock3, Play, X } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Btn } from "../../components/ui";
import {
  type TrainingState,
  type Job,
  type Snapshot,
  cancel,
  priority,
  tick,
  profiles,
  fmt,
  datasets,
} from "../../models/trainingModel";

export function Pop({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      className={"tr-pop" + (wide ? " wide" : "")}
    >
      <div className="column">
        <div className="between">
          <h2>{title}</h2>
          <button aria-label="关闭" onClick={close}>
            <X size={17} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
type Props = {
  state: TrainingState;
  commit: (next: TrainingState, message?: string) => void;
  open: boolean;
};
function JobLog({ job }: { job: Job }) {
  const profile = profiles[job.profile];
  return (
    <>
      <div className="between">
        <strong>{job.snapshot.name}</strong>
        <span className="chip">{job.status}</span>
      </div>
      <pre className="tr-log">
        {[
          job.created +
            "  job #" +
            job.id +
            "  ·  " +
            profile.name +
            "  ·  " +
            profile.size +
            "px  ·  " +
            job.epochs +
            " epoch",
          "起始权重  " + job.weight,
          "数据集  " +
            job.snapshot.split.join(" / ") +
            "  ·  " +
            job.snapshot.tags.join(", "),
          job.status === "queued"
            ? "排队中，等待训练时段与空闲槽位。"
            : "准备数据集  ✓",
          ...Array.from({ length: Math.min(job.epoch, 12) }, (_, i) => {
            const e = job.epoch - Math.min(job.epoch, 12) + i + 1;
            return (
              "epoch " +
              e +
              "/" +
              job.epochs +
              "  ·  mAP50-95 = " +
              (((job.score || 0) * e) / job.epoch).toFixed(4)
            );
          }),
          job.status === "completed"
            ? "训练完成"
            : job.status === "cancelled"
              ? "已取消"
              : job.status === "running"
                ? "训练中…"
                : "",
        ].join("\n")}
      </pre>
    </>
  );
}
function SnapshotInfo({
  snap,
  jobs,
  log,
}: {
  snap: Snapshot;
  jobs: Job[];
  log: (id: number) => void;
}) {
  return (
    <>
      <strong>{snap.name}</strong>
      <div className="grid3 mini">
        {["train", "val", "test"].map((t, i) => (
          <div key={t}>
            {t}
            <strong>{fmt(snap.split[i])}</strong>
          </div>
        ))}
      </div>
      <div>
        自检 <span className="tr-ok">通过</span>　
        {snap.warnings.length ? (
          <span className="tr-warn">
            实例数不足 50　{snap.warnings.join("、")}
          </span>
        ) : (
          "无告警"
        )}
        　·　{snap.ids.length} 个批次　·　{fmt(snap.instances)} 个实例
      </div>
      <div className="row tr-flex">
        {snap.tags.map((x, i) => (
          <span className="chip" key={x}>
            {i}　{x}
          </span>
        ))}
      </div>
      <details>
        <summary>来源批次（{snap.ids.length}）</summary>
        {snap.ids.map((i) => (
          <p className="hint" key={i}>
            {datasets[i].name}
          </p>
        ))}
      </details>
      <h3>历史作业</h3>
      {jobs.length ? (
        jobs.map((j) => (
          <div className="between" key={j.id}>
            <span>
              {j.created}　{profiles[j.profile].name}　{j.status}　{j.epoch}/
              {j.epochs}
            </span>
            <Btn cls="sm" on={() => log(j.id)}>
              日志
            </Btn>
          </div>
        ))
      ) : (
        <small>还没有训练作业</small>
      )}
    </>
  );
}
function TableHead({ titles }: { titles: string }) {
  return (
    <thead>
      <tr>
        {titles.split("|").map((x) => (
          <th key={x}>{x}</th>
        ))}
      </tr>
    </thead>
  );
}
export function TrainingQueue({ state, commit, open }: Props) {
  const [confirm, setConfirm] = useState<number | "all">(),
    [detail, setDetail] = useState<Snapshot>(),
    [log, setLog] = useState<number>();
  const jobs = state.jobs;
  const queue = jobs.filter((j) => j.status === "queued");
  const active = jobs.find((j) => j.status === "running");
  const current = jobs.find((j) => j.id === log);
  const recent = jobs
    .slice()
    .sort((a, b) => b.id - a.id)
    .slice(0, 15);
  const cancelIds = confirm === "all" ? queue.map((j) => j.id) : [confirm];
  return (
    <>
      <section id="trainingQueue" className="card column tr-queue">
        <div className="row tr-flex">
          <h2>训练队列</h2>
          <span className={open ? "tr-ok" : "tr-warn"}>
            <Clock3 size={12} />
            训练时段 20:00–08:00 · {open ? "已开启" : "已关闭"}
          </span>
          <small>槽位 {active ? 1 : 0} / 1</small>
          <Btn
            cls="bad sm right"
            disabled={!queue.length}
            on={() => setConfirm("all")}
          >
            清空队列
          </Btn>
        </div>
        {active && (
          <div className="tr-active stack">
            <div className="row">
              <span className="tr-ok">训练中</span>
              <b className="ell">{active.snapshot.name}</b>
              <span className="right">
                {profiles[active.profile].name}　{active.epoch} /{" "}
                {active.epochs} epoch
              </span>
              <Btn cls="sm" on={() => setLog(active.id)}>
                日志
              </Btn>
              <Btn cls="sm bad" on={() => setConfirm(active.id)}>
                停止
              </Btn>
            </div>
            <div className="bar">
              <i
                style={{ width: (100 * active.epoch) / active.epochs + "%" }}
              />
            </div>
          </div>
        )}
        <div className="between">
          <h3>排队中（{queue.length}）</h3>
          {!!queue.length && (
            <small>仅本地模拟，每次运行一个作业。可手动演示时段外训练。</small>
          )}
        </div>
        {!queue.length ? (
          <p className="choose">
            队列为空。时段外提交的作业会排在这里，到点自动开始。
          </p>
        ) : (
          <div className="tr-queueList">
            {queue.map((j, i) => (
              <div className="row" key={j.id}>
                <span className="tr-rank">{i + 1}</span>
                <div className="stack">
                  <b className="ell" title={j.snapshot.name}>
                    {j.snapshot.name}
                  </b>
                  <small>
                    {j.snapshot.tags.length} 类 ·{" "}
                    {fmt(j.snapshot.split.reduce((s, c) => s + c, 0))} 张 ·{" "}
                    {j.created}
                  </small>
                </div>
                <span className="chip">{profiles[j.profile].name}</span>
                <small>{j.epochs} epoch</small>
                <span className="tr-warn">
                  {active ? "等待槽位" : "等待时段"}
                </span>
                <div className="row sm">
                  <Btn
                    icon={ArrowUpToLine}
                    disabled={!i}
                    on={() => commit(priority(state, j.id), "已移到队首")}
                  >
                    置顶
                  </Btn>
                  <Btn
                    icon={Play}
                    disabled={!!active}
                    on={() =>
                      commit(
                        tick(state, Date.now(), j.id),
                        "已开始本地模拟训练",
                      )
                    }
                  >
                    模拟运行
                  </Btn>
                  <Btn on={() => setConfirm(j.id)}>移出</Btn>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="card">
        <div className="between">
          <h2>已有快照</h2>共 {state.snapshots.length} 个 ·
          点「详情」看自检、告警与历史作业
        </div>
        <table>
          <TableHead titles="名称|类目|train / val / test|自检|创建|操作" />
          <tbody>
            {state.snapshots.map((s) => (
              <tr key={s.id}>
                <td>
                  <span className="ell tr-name" title={s.name}>
                    {s.name}
                  </span>
                </td>
                <td>
                  <span className="ell tr-name" title={s.tags.join("、")}>
                    {s.tags.join("、")}
                  </span>
                </td>
                <td>{s.split.map(fmt).join(" / ")}</td>
                <td>
                  <span className="tr-ok">通过</span>
                </td>
                <td>{s.created}</td>
                <td>
                  <Btn cls="sm" on={() => setDetail(s)}>
                    详情
                  </Btn>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card">
        <div className="between">
          <h2>训练作业</h2>最近 15 条
        </div>
        <table>
          <TableHead titles="创建|档位|状态|进度|mAP50-95|门禁|操作" />
          <tbody>
            {recent.map((j) => (
              <tr key={j.id}>
                <td>{j.created}</td>
                <td>{profiles[j.profile].name}</td>
                <td>
                  <span
                    className={
                      j.status === "queued"
                        ? "tr-warn"
                        : j.status === "cancelled"
                          ? ""
                          : "tr-ok"
                    }
                  >
                    {j.status}
                  </span>
                </td>
                <td>
                  {j.epoch}/{j.epochs}
                </td>
                <td>{j.score?.toFixed(3) ?? "—"}</td>
                <td>
                  {j.status !== "completed" ? (
                    "—"
                  ) : j.snapshot.warnings.length ? (
                    <span
                      className="tr-warn"
                      title={j.snapshot.warnings.join("、")}
                    >
                      告警 {j.snapshot.warnings.length} 项
                    </span>
                  ) : (
                    <span className="tr-ok">通过</span>
                  )}
                </td>
                <td>
                  <Btn cls="sm" on={() => setLog(j.id)}>
                    日志
                  </Btn>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card">
        <div className="between">
          <h2>模型版本</h2>同一时刻只有一个 champion
        </div>
        <table>
          <TableHead titles="名称|阶段|mAP50-95|文件|操作" />
          <tbody>
            <tr>
              <td style={{ textAlign: "center" }} colSpan={5}>
                还没有已发布的模型版本
              </td>
            </tr>
          </tbody>
        </table>
      </section>
      {confirm !== undefined && (
        <Pop
          title={
            confirm === "all"
              ? "清空队列"
              : confirm === active?.id
                ? "停止训练"
                : "移出队列"
          }
          close={() => setConfirm(undefined)}
        >
          <p>
            {confirm === "all"
              ? "确认取消 " +
                queue.length +
                " 个排队作业？正在训练的作业不会中断。"
              : "确认取消「" +
                jobs.find((j) => j.id === confirm)?.snapshot.name +
                "」的模拟作业？"}{" "}
            已有快照将保留。
          </p>
          <div className="row right">
            <Btn on={() => setConfirm(undefined)}>返回</Btn>
            <Btn
              cls="bad"
              disabled={!cancelIds.length}
              on={() => {
                commit(
                  cancel(state, confirm === "all" ? undefined : confirm),
                  "已更新训练队列",
                );
                setConfirm(undefined);
              }}
            >
              确认取消
            </Btn>
          </div>
        </Pop>
      )}
      {detail && (
        <Pop title="快照详情" close={() => setDetail(undefined)}>
          <SnapshotInfo
            snap={detail}
            jobs={jobs.filter((j) => j.snapshot.id === detail.id)}
            log={setLog}
          />
        </Pop>
      )}
      {current && (
        <Pop title="训练日志" close={() => setLog(undefined)}>
          <JobLog job={current} />
        </Pop>
      )}
    </>
  );
}

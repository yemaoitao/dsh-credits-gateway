window.__ModuleLoader__.load({
	id: "dsh-credits-gateway",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		const React = require("react");
		const h = React.createElement;

		const CSS = [
			".tc-root{display:flex;flex-direction:column;gap:14px;padding:20px;max-width:980px;margin:0 auto;color:var(--dsw-alias-label-primary,#1f2329);font-size:13px;line-height:1.5;}",
			".tc-head{display:flex;flex-direction:column;gap:4px;padding:0 2px 4px;}",
			".tc-title{font-size:17px;font-weight:600;}",
			".tc-sub{color:var(--dsw-alias-label-secondary,#6b7280);font-size:12px;}",
			".tc-card{border:1px solid var(--dsw-alias-border-l1,#e5e7eb);border-radius:12px;background:var(--dsw-alias-bg-layer-1,#fff);padding:16px;display:flex;flex-direction:column;gap:12px;box-shadow:0 1px 2px rgba(0,0,0,.03);}",
			".tc-card-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}",
			".tc-card-title{font-weight:600;font-size:14px;flex:1;}",
			".tc-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}",
			".tc-platforms{display:grid;grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:12px;}",
			".tc-platform{border:1px solid var(--dsw-alias-border-l1,#e5e7eb);border-radius:12px;padding:14px;background:var(--dsw-alias-bg-layer-1,#fff);display:flex;flex-direction:column;gap:10px;}",
			".tc-platform-head{display:flex;align-items:center;gap:10px;}",
			".tc-icon{width:36px;height:36px;border-radius:9px;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:12px;letter-spacing:.5px;flex:0 0 auto;}",
			".tc-icon.trae{background:linear-gradient(135deg,#0fb878,#079668);}",
			".tc-icon.wb{background:linear-gradient(135deg,#3b82f6,#1d4ed8);}",
			".tc-platform-title{flex:1;display:flex;flex-direction:column;gap:1px;min-width:0;}",
			".tc-platform-name{font-weight:600;font-size:14px;}",
			".tc-platform-sub{font-size:11px;color:var(--dsw-alias-label-secondary,#6b7280);}",
			".tc-status{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--dsw-alias-label-secondary,#6b7280);white-space:nowrap;}",
			".tc-status .dot{width:7px;height:7px;border-radius:50%;background:#9ca3af;}",
			".tc-status.on{color:#16a34a;}",
			".tc-status.on .dot{background:#22c55e;}",
			".tc-status.off{color:#d33;}",
			".tc-status.off .dot{background:#ef4444;}",
			".tc-url{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}",
			".tc-code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;background:var(--dsw-alias-bg-layer-2,#f5f6f7);border:1px solid var(--dsw-alias-border-l1,#eceef1);border-radius:6px;padding:3px 7px;color:#374151;word-break:break-all;}",
			".tc-stats{display:flex;gap:8px;flex-wrap:wrap;}",
			".tc-stat{border:1px solid var(--dsw-alias-border-l1,#eceef1);border-radius:8px;padding:5px 9px;background:var(--dsw-alias-bg-layer-2,#fafafa);display:flex;align-items:center;gap:5px;}",
			".tc-stat-num{font-size:13px;font-weight:600;}",
			".tc-stat-lbl{font-size:11px;color:var(--dsw-alias-label-secondary,#6b7280);}",
			".tc-btn{height:30px;padding:0 12px;border:1px solid var(--dsw-alias-border-l1,#dcdfe6);border-radius:8px;background:#fff;color:#1f2329;cursor:pointer;font-size:12px;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;box-sizing:border-box;}",
			".tc-btn:hover{border-color:#b8bec9;background:#fafafa;}",
			".tc-btn.primary{border-color:#16a34a;color:#16a34a;font-weight:600;}",
			".tc-btn.blue{border-color:#2563eb;color:#2563eb;font-weight:600;}",
			".tc-btn.danger{border-color:#fecaca;color:#d33;}",
			".tc-btn:disabled{opacity:.5;cursor:default;}",
			".tc-badge{padding:2px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l1,#e5e7eb);font-size:11px;color:var(--dsw-alias-label-secondary,#6b7280);background:var(--dsw-alias-bg-layer-2,#f7f8fa);white-space:nowrap;}",
			".tc-badge.on{color:#16a34a;border-color:#bbf7d0;background:#f0fdf4;}",
			".tc-badge.off{color:#d33;border-color:#fecaca;background:#fef2f2;}",
			".tc-badge.credit{color:#b45309;border-color:#fde68a;background:#fffbeb;}",
			".tc-ok{color:#16a34a;font-size:12px;word-break:break-all;}",
			".tc-err{color:#d33;font-size:12px;word-break:break-all;}",
			".tc-muted{color:var(--dsw-alias-label-secondary,#6b7280);font-size:12px;}",
			".tc-accounts{display:flex;flex-direction:column;gap:8px;}",
			".tc-account{border:1px solid var(--dsw-alias-border-l1,#eceef1);border-radius:10px;padding:10px 12px;display:flex;gap:6px;align-items:center;flex-wrap:wrap;background:var(--dsw-alias-bg-layer-2,#fafafa);}",
			".tc-account-main{flex:1;min-width:150px;display:flex;flex-direction:column;gap:2px;}",
			".tc-account-side{display:flex;align-items:center;gap:6px;flex-wrap:nowrap;flex:0 0 auto;margin-left:auto;}",
			".tc-account-side .tc-btn{height:28px;padding:0 8px;font-size:11px;}",
			".tc-account-side .tc-badge{padding:2px 6px;}",
			".tc-account-name{font-weight:600;font-size:13px;}",
			".tc-account-meta{font-size:11px;color:var(--dsw-alias-label-secondary,#6b7280);}",
			".tc-login{border:1px dashed #cbd5e1;border-radius:10px;padding:11px 12px;display:flex;flex-direction:column;gap:8px;background:#f8fafc;}",
			".tc-login.pending{border-color:#93c5fd;background:#eff6ff;}",
			".tc-login.done{border-color:#bbf7d0;background:#f0fdf4;}",
			".tc-login.failed{border-color:#fecaca;background:#fef2f2;}",
			".tc-manage{width:100%;height:32px;padding:0 2px;border:0;border-top:1px solid var(--dsw-alias-border-l1,#eceef1);background:transparent;color:#1f2329;cursor:pointer;display:flex;align-items:center;gap:8px;font-size:12px;text-align:left;}",
			".tc-manage:hover{color:#16a34a;}",
			".tc-manage-title{font-weight:600;flex:1;}",
			".tc-account-panel{display:flex;flex-direction:column;gap:8px;padding-top:2px;}",
		].join("\n");

		function api(path, opts) {
			return fetch("/plug-trae-cn/" + path, Object.assign({ headers: { accept: "application/json" } }, opts))
				.then((res) => res.json().catch(() => ({ ok: false, error: "HTTP " + res.status })));
		}
		function post(path, body) {
			return api(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
		}
		function fmtTime(value) {
			if (!value) return "—";
			const d = new Date(value);
			if (isNaN(d.getTime())) return String(value);
			return d.toLocaleString();
		}
		function fmtExpire(value) {
			if (!value) return "有效期未知";
			const left = value - Date.now();
			if (left <= 0) return "Token 已过期，请重新登录";
			const days = Math.floor(left / 86400000);
			const hours = Math.floor((left % 86400000) / 3600000);
			if (days > 0) return "Token 剩余 " + days + " 天 " + hours + " 小时";
			return "Token 剩余 " + Math.max(1, hours) + " 小时";
		}
		function fmtCredits(value) {
			if (value === null || value === undefined || value === "" || isNaN(Number(value))) return "—";
			const n = Number(value);
			if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
			if (n >= 1000) return (n / 1000).toFixed(2).replace(/0+$/, "").replace(/\.$/, "") + "K";
			return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
		}
		function errMsg(e) {
			if (e === null || e === undefined) return "未知错误";
			if (typeof e === "string") return e;
			if (e.message !== undefined) return String(e.message);
			return String(e);
		}

		function PlatformCard(props) {
			const p = props.platform;
			const statusText = p.accountsEnabled > 0 ? "已连接" : (p.accountsTotal > 0 ? "账号已停用" : "待添加账号");
			const statusClass = p.accountsEnabled > 0 ? "on" : "off";
			return h("div", { className: "tc-platform" },
				h("div", { className: "tc-platform-head" },
					h("div", { className: "tc-icon " + props.iconClass }, props.iconText),
					h("div", { className: "tc-platform-title" },
						h("div", { className: "tc-platform-name" }, props.title),
						h("div", { className: "tc-platform-sub" }, props.subtitle),
					),
					h("span", { className: "tc-status " + statusClass }, h("span", { className: "dot" }), statusText),
				),
				h("div", { className: "tc-url" },
					h("span", { className: "tc-code" }, p.baseURL),
					h("button", { className: "tc-btn", onClick: () => props.onCopy(p.baseURL) }, props.copied ? "已复制 ✓" : "复制地址"),
				),
				h("div", { className: "tc-stats" },
					h("div", { className: "tc-stat" }, h("span", { className: "tc-stat-num" }, p.accountsEnabled + "/" + p.accountsTotal), h("span", { className: "tc-stat-lbl" }, "账号")),
					h("div", { className: "tc-stat" }, h("span", { className: "tc-stat-num" }, fmtCredits(p.totalCredits)), h("span", { className: "tc-stat-lbl" }, "总额度")),
					h("div", { className: "tc-stat" }, h("span", { className: "tc-stat-num" }, String(p.models)), h("span", { className: "tc-stat-lbl" }, "模型")),
					h("div", { className: "tc-stat" }, h("span", { className: "tc-stat-num" }, String(p.requests)), h("span", { className: "tc-stat-lbl" }, "请求")),
					h("div", { className: "tc-stat" }, h("span", { className: "tc-stat-num" }, String(p.errors)), h("span", { className: "tc-stat-lbl" }, "累计失败")),
				),
				h("div", { className: "tc-muted" }, props.transport),
				p.lastError ? h("div", { className: "tc-err" }, "最近错误：" + p.lastError) : null,
				h("div", { className: "tc-row" },
					h("button", { className: "tc-btn", disabled: props.busy, onClick: props.onTest }, props.testing ? "测试中…" : "测试连接"),
					props.children || null,
				),
				h("button", { type: "button", className: "tc-manage", onClick: props.onToggleExpand },
					h("span", { className: "tc-manage-title" }, "账号管理"),
					h("span", { className: "tc-muted" }, p.accountsEnabled + "/" + p.accountsTotal + " 启用"),
					h("span", { className: "tc-muted" }, props.expanded ? "收起 ▴" : "展开 ▾"),
				),
				props.expanded ? h("div", { className: "tc-account-panel" }, props.accountNode) : null,
				props.status ? h("div", { className: props.status.kind === "ok" ? "tc-ok" : "tc-err", style: { paddingTop: 2 } }, props.status.text) : null,
			);
		}

		function AccountList(props) {
			const list = props.accounts;
			if (list.length === 0) return h("div", { className: "tc-muted" }, props.emptyText);
			return h("div", { className: "tc-accounts" }, list.map((account) => {
				const creditsText = fmtCredits(account.credits);
				const checkinText = account.checkedInToday ? "今日已签到" : (account.checkin && account.checkin.message ? account.checkin.message : "");
				return h("div", { className: "tc-account", key: props.platform + ":" + account.id },
					h("div", { className: "tc-account-main" },
						h("div", { className: "tc-account-name" }, account.nickname),
						h("div", { className: "tc-account-meta" },
							(account.domain ? account.domain + " · " : "") +
							"请求 " + account.requests + " 次" +
							(account.lastUsedAt ? " · 最近使用 " + fmtTime(account.lastUsedAt) : "")
						),
						h("div", { className: "tc-account-meta" },
							"积分余额 " + creditsText +
							(account.creditsTotal !== null && account.creditsTotal !== undefined ? " / " + fmtCredits(account.creditsTotal) : "") +
							(checkinText ? " · " + checkinText : "") +
							(account.creditsError ? " · 余额读取失败：" + account.creditsError : "")
						),
					),
					h("div", { className: "tc-account-side" },
						h("span", { className: "tc-badge credit" }, "积分 " + creditsText),
						h("button", {
							className: "tc-btn",
							disabled: props.busy,
							onClick: () => props.onTestAccount(account),
						}, props.testingAccountId === account.id ? "测试中…" : "测试"),
						h("button", { className: "tc-btn", disabled: props.busy, onClick: () => props.onToggle(account) }, account.enabled ? "停用" : "启用"),
						h("button", { className: "tc-btn danger", disabled: props.busy, onClick: () => props.onDeleteAccount(account) }, "删除"),
					),
				);
			}));
		}

		function TraeCnSettings() {
			const [snap, setSnap] = React.useState(null);
			const [busy, setBusy] = React.useState("");
			const [status, setStatus] = React.useState(null);
			const [platformStatus, setPlatformStatus] = React.useState({ trae: null, workbuddy: null });
			const setPlatformMessage = (platform, value) => setPlatformStatus((prev) => Object.assign({}, prev, { [platform]: value }));
			const [copied, setCopied] = React.useState("");
			const [expanded, setExpanded] = React.useState({ trae: false, workbuddy: false });
			const toggleExpanded = (platform) => setExpanded((prev) => Object.assign({}, prev, { [platform]: !prev[platform] }));

			const load = () => api("status").then((s) => {
				if (s && s.ok) setSnap(s);
				else setStatus({ kind: "err", text: "加载失败：" + errMsg(s && s.error) });
			}).catch((e) => setStatus({ kind: "err", text: errMsg(e) }));

			React.useEffect(() => { load(); }, []);

			const wbLogin = snap && snap.workbuddyLogin ? snap.workbuddyLogin : null;
			const traeLogin = snap && snap.traeLogin ? snap.traeLogin : null;
			React.useEffect(() => {
				if (!traeLogin || traeLogin.status !== "pending") return undefined;
				const timer = setInterval(() => {
					api("trae-login/status").then((r) => {
						if (r && r.ok) setSnap(r);
					}).catch(() => {});
				}, 1500);
				return () => clearInterval(timer);
			}, [traeLogin && traeLogin.status, traeLogin && traeLogin.startedAt]);
			React.useEffect(() => {
				if (!traeLogin) return;
				if (traeLogin.status === "done") setPlatformMessage("trae", null);
				else if (traeLogin.status === "failed") setPlatformMessage("trae", { kind: "err", text: traeLogin.error || "TRAE 登录失败" });
			}, [traeLogin && traeLogin.status, traeLogin && traeLogin.nickname]);
			React.useEffect(() => {
				if (!wbLogin || wbLogin.status !== "pending") return undefined;
				const timer = setInterval(() => {
					api("workbuddy-login/status").then((r) => {
						if (r && r.ok) setSnap(r);
					}).catch(() => {});
				}, 1500);
				return () => clearInterval(timer);
			}, [wbLogin && wbLogin.status, wbLogin && wbLogin.startedAt]);

			React.useEffect(() => {
				if (!wbLogin) return;
				if (wbLogin.status === "done") setPlatformMessage("workbuddy", null);
				else if (wbLogin.status === "failed") setPlatformMessage("workbuddy", { kind: "err", text: wbLogin.error || "WorkBuddy 登录失败" });
			}, [wbLogin && wbLogin.status, wbLogin && wbLogin.nickname]);

			const run = (name, promise, platform) => {
				const setMessage = (value) => {
					if (platform) setPlatformMessage(platform, value);
					else setStatus(value);
				};
				setMessage(null);
				setBusy(name);
				Promise.resolve(promise).then((r) => {
					if (r && r.ok) {
						setMessage({ kind: "ok", text: r.summary || "完成" });
						if (r.status) setSnap(r);
					} else {
						setMessage({ kind: "err", text: (r && r.error) || "操作失败" });
						if (r && r.status) setSnap(r);
					}
				}).catch((e) => setMessage({ kind: "err", text: errMsg(e) })).finally(() => setBusy(""));
			};

			const toggleAccount = (platform, account) => {
				run("account", post("account", { platform, id: account.id, enabled: !account.enabled }), platform);
			};
			const testAccount = (platform, account) => {
				run("acc-test:" + platform + ":" + account.id, post("test-account", { platform, id: account.id }), platform);
			};

			const deleteAccount = (platform, account) => {
				const name = account.nickname || account.id;
				const ok = typeof window !== "undefined" && typeof window.confirm === "function"
					? window.confirm("确定删除账号 " + name + "？\n这会从本代理和凭据库中移除该账号，且不可恢复。")
					: true;
				if (!ok) return;
				run("delete:" + platform + ":" + account.id, post("delete-account", { platform, id: account.id }), platform);
			};

			const copyBase = (text) => {
				if (navigator.clipboard && navigator.clipboard.writeText) {
					navigator.clipboard.writeText(text).then(() => {
						setCopied(text);
						setTimeout(() => setCopied(""), 1500);
					}).catch(() => {});
				}
			};

			const startWorkbuddyLogin = () => {
				run("login", post("workbuddy-login/start", {}).then((r) => {
					if (r && r.ok && r.authUrl) {
						try { window.open(r.authUrl, "_blank", "noopener,noreferrer"); } catch (e) { /* link below still works */ }
					}
					return r;
				}), "workbuddy");
			};
			const startTraeLogin = () => {
				run("login", post("trae-login/start", {}).then((r) => {
					if (r && r.ok && r.authUrl) {
						try { window.open(r.authUrl, "_blank", "noopener,noreferrer"); } catch (e) { /* link below still works */ }
					}
					return r;
				}), "trae");
			};

			const runCheckin = () => run("checkin", post("checkin", {}));
			const toggleAutoCheckin = () => run("checkin-toggle", post("checkin-config", { enabled: !(snap && snap.status && snap.status.autoCheckinEnabled) }));

			const st = snap ? snap.status : null;
			const accounts = snap ? snap.accounts : [];
			const wbAccounts = snap ? snap.workbuddyAccounts : [];
			return h("div", { className: "tc-root" },
				h("div", { className: "tc-head" },
					h("div", { className: "tc-title" }, "DSH Credits Gateway"),
					h("div", { className: "tc-sub" }, "dsh-credits-gateway · TRAE CN / WorkBuddy CN 积分网关，把账号里的积分接入 DeepSeek Harness。"),
				),

				h("div", { className: "tc-card" },
					h("div", { className: "tc-card-head" },
						h("span", { className: "tc-card-title" }, "平台"),
						st ? h("span", { className: "tc-muted" }, "已运行 " + st.uptime) : null,
						h("button", { className: "tc-btn", disabled: busy !== "", onClick: () => run("refresh", api("status")) }, busy === "refresh" ? "刷新中…" : "刷新"),
						h("button", { className: "tc-btn", disabled: busy !== "", onClick: () => run("reset", post("reset-stats")) }, "重置统计"),
					),
					st ? h("div", { className: "tc-platforms" },
						h(PlatformCard, {
							platform: st.trae, title: "TRAE CN", subtitle: "字节跳动 · Trae CN 账号", iconClass: "trae", iconText: "TR",
							transport: "v5 · " + st.trae.appVersion + " · 提供方 " + st.trae.provider,
							copied: copied === st.trae.baseURL, onCopy: copyBase, busy: busy !== "",
							testing: busy === "test-trae", onTest: () => run("test-trae", post("test", { platform: "trae" }), "trae"),
							status: platformStatus.trae,
							expanded: expanded.trae, onToggleExpand: () => toggleExpanded("trae"),
							children: traeLogin && traeLogin.status === "pending"
								? h(React.Fragment, null,
									h("span", { className: "tc-badge on" }, "等待浏览器登录"),
									traeLogin.authUrl ? h("a", { className: "tc-btn blue", href: traeLogin.authUrl, target: "_blank", rel: "noreferrer" }, "打开登录页") : null,
								)
								: h("button", { className: "tc-btn blue", disabled: busy !== "", onClick: startTraeLogin }, busy === "login" ? "正在获取登录页…" : "添加账号"),
							accountNode: h(React.Fragment, null,
								traeLogin && traeLogin.status === "failed" ? h("div", { className: "tc-login failed" },
									h("div", { className: "tc-err" }, traeLogin.error || "登录失败，请重试"),
								) : null,
								h(AccountList, {
									platform: "trae", accounts, busy: busy !== "",
									testingAccountId: busy.startsWith("acc-test:trae:") ? busy.slice("acc-test:trae:".length) : "",
									emptyText: "还没有 TRAE 账号。请点上方“添加账号”或到 Our Free Model → TRAE 添加。",
									onToggle: (a) => toggleAccount("trae", a),
									onTestAccount: (a) => testAccount("trae", a),
									onDeleteAccount: (a) => deleteAccount("trae", a),
								}),
							),
						}),
						h(PlatformCard, {
							platform: st.workbuddy, title: "WorkBuddy CN", subtitle: "腾讯 · CodeBuddy / WorkBuddy", iconClass: "wb", iconText: "WB",
							transport: "OpenAI 兼容 · 提供方 " + st.workbuddy.provider,
							copied: copied === st.workbuddy.baseURL, onCopy: copyBase, busy: busy !== "",
							testing: busy === "test-wb", onTest: () => run("test-wb", post("test", { platform: "workbuddy" }), "workbuddy"),
							status: platformStatus.workbuddy,
							expanded: expanded.workbuddy, onToggleExpand: () => toggleExpanded("workbuddy"),
							children: wbLogin && wbLogin.status === "pending"
								? h(React.Fragment, null,
									h("span", { className: "tc-badge on" }, "等待浏览器登录"),
									wbLogin.authUrl ? h("a", { className: "tc-btn blue", href: wbLogin.authUrl, target: "_blank", rel: "noreferrer" }, "打开登录页") : null,
								)
								: h("button", { className: "tc-btn blue", disabled: busy !== "", onClick: startWorkbuddyLogin }, busy === "login" ? "正在获取登录页…" : "添加账号"),
							accountNode: h(React.Fragment, null,
								wbLogin && wbLogin.status === "failed" ? h("div", { className: "tc-login failed" },
									h("div", { className: "tc-err" }, wbLogin.error || "登录失败，请重试"),
								) : null,
								h(AccountList, {
									platform: "workbuddy", accounts: wbAccounts, busy: busy !== "",
									testingAccountId: busy.startsWith("acc-test:workbuddy:") ? busy.slice("acc-test:workbuddy:".length) : "",
									emptyText: "还没有可用的 WorkBuddy 账号。",
									onToggle: (a) => toggleAccount("workbuddy", a),
									onTestAccount: (a) => testAccount("workbuddy", a),
									onDeleteAccount: (a) => deleteAccount("workbuddy", a),
								}),
							),
						}),
					) : null,
					st ? h("div", { className: "tc-row" },
						h("button", { className: "tc-btn primary", disabled: busy !== "", onClick: runCheckin }, busy === "checkin" ? "签到中…" : "立即签到"),
						h("button", { className: "tc-btn", disabled: busy !== "", onClick: toggleAutoCheckin }, st.autoCheckinEnabled ? "自动签到：已开启" : "自动签到：已关闭"),
						h("span", { className: "tc-muted" }, "每天自动签到一次（北京时间 08:00–22:00 随机时间）"),
					) : null,
				),

				h("div", { className: "tc-card" },
					h("div", { className: "tc-card-title" }, "使用说明"),
					h("div", { className: "tc-muted" }, "1. 刷新 DSH 页面；2. 在模型选择器选择 “Trae CN 积分” 或 “WorkBuddy 积分”；3. 选择模型开始对话。"),
					h("div", { className: "tc-muted" }, "占位 API Key 凭据（TRAE_CN_PROXY_KEY / WORKBUDDY_PROXY_KEY）由插件自动写入 DSH 凭据库，代理本身不校验该值。"),
					h("div", { className: "tc-muted" }, "图片输入无需额外配置：TRAE 23/25 个模型、WorkBuddy 全部 23 个模型已声明支持图片。选择这些模型后，在 DSH 输入框直接附加图片即可。TRAE 图片先上传到对象存储再以 image_id 传给 v5；WorkBuddy 直接透传 image_url。TRAE 的 glm-5.3、DeepSeek-V4-Pro-Official 为纯文本模型。"),
					h("div", { className: "tc-muted" }, "每个账号行内的“测试”只使用该账号；顶部“总额度”为本平台已启用账号的积分余额之和。"),
				),

				status ? h("div", { className: status.kind === "ok" ? "tc-ok" : "tc-err" }, status.text) : null,
			);
		}

		function apply(ctx) {
			ctx.effect(() => {
				const tag = document.createElement("style");
				tag.dataset.plugin = "dsh-credits-gateway";
				tag.textContent = CSS;
				document.head.appendChild(tag);
				return () => { tag.remove(); };
			}, "dsh-credits-gateway: css");
			const slots = ctx.get("slots");
			if (slots === undefined) return;
			slots.inject("settings.section", () => slots.register(
				{ name: "settings.section", id: "plug-trae-cn", order: 42, label: "DSH Credits Gateway" },
				() => h(TraeCnSettings, null),
			));
		}

		exports.apply = apply;
		return module.exports;
	},
});

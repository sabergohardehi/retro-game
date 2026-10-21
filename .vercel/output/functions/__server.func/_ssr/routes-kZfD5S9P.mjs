import { i as __toESM } from "../_runtime.mjs";
import { K as require_react, b as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-kZfD5S9P.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function Home() {
	const ref = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		if (!ref.current) return;
		let alive = true;
		let cleanup = () => {};
		import("./boot-17prBxtL.mjs").then((mod) => {
			const boot = mod;
			if (!alive || !ref.current) return;
			cleanup = boot.mountLowtown(ref.current);
		});
		return () => {
			alive = false;
			cleanup();
		};
	}, []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		ref,
		className: "lt-root",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "lt-boot",
			children: "Loading district…"
		})
	});
}
//#endregion
export { Home as component };

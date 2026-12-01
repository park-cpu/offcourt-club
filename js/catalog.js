// ─────────────────────────────────────────────────────────────
// 서비스 전체 아바타 아이템 (v1.40.0~) — 서비스 운영자만 등록 · 수정 (#/hub/ops/items)
//   catalog/{id} = 아이템 문서 (예전 클럽 items와 같은 모양). 기본 아이템(b_…) 수정은 같은 id에 name · price · active만
//   모든 클럽이 같은 상점을 씀. 예전 클럽(Offcourt)의 items는 그대로 읽어서 이미 산 아이템이 안 사라지게 함
//   (같은 id면 서비스 쪽이 이김)
// ─────────────────────────────────────────────────────────────
import { slist, sbatch, putOp } from './service.js';

let items = [];
let loaded = false;
const rerender = () => window.dispatchEvent(new Event('rerender'));

export const catalogItems = () => items;
export const catalogLoaded = () => loaded;

export async function loadCatalog() {
  items = await slist('catalog').catch(() => []);
  loaded = true;
  rerender();
}

export async function putCatalog(...docs) {
  await sbatch(docs.map((d) => putOp(`catalog/${d.id}`, d)));
  const ids = new Set(docs.map((d) => d.id));
  items = [...items.filter((x) => !ids.has(x.id)), ...docs];
  rerender();
}

export async function removeCatalog(id) {
  await sbatch([{ type: 'del', path: `catalog/${id}` }]);
  items = items.filter((x) => x.id !== id);
  rerender();
}

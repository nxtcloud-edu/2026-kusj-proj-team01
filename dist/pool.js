// 객체 풀과 공유 자원 캐시. THREE·DOM에 의존하지 않아 Node에서 테스트할 수 있다.
//
// 자원 소유 규칙 (3-0)
//  - 지오메트리·재질·텍스처처럼 여러 객체가 함께 쓰는 자원은 캐시/모듈 상수가 소유한다.
//  - 아이템을 화면에서 치울 때는 풀로 되돌리기만 하며, 공유 자원에 dispose를 호출하지 않는다.

// 같은 key의 객체를 재사용한다. create는 풀에 여유가 없을 때만 호출된다.
// reset은 꺼낼 때마다 호출되어 이전 사용 흔적(위치, 회전, 표시 여부)을 지운다.
// maxFree: key마다 보관하는 반납 객체의 최대 수. 넘치면 보관하지 않고 버린다(메모리 상한). 버려진 객체는 onDiscard로 알린다.
export function createObjectPool({ create, reset = () => {}, maxFree = Infinity, onDiscard = () => {} }) {
  const free = new Map();     // key -> 반납된 객체 목록
  const owner = new Map();    // 사용 중인 객체 -> key
  const created = new Map();  // key -> 지금까지 만든 개수
  const discarded = new Map();// key -> 상한 때문에 버린 개수
  return {
    acquire(key) {
      const list = free.get(key);
      let obj = list ? list.pop() : undefined;
      if (obj === undefined) { obj = create(key); created.set(key, (created.get(key) || 0) + 1); }
      reset(obj, key);
      owner.set(obj, key);
      return obj;
    },
    // 사용 중인 객체만 반납한다. 이미 반납했거나 풀 소속이 아니면 false (이중 반납 방지)
    release(obj) {
      const key = owner.get(obj);
      if (key === undefined) return false;
      owner.delete(obj);
      if (!free.has(key)) free.set(key, []);
      const list = free.get(key);
      if (list.length >= maxFree) { discarded.set(key, (discarded.get(key) || 0) + 1); onDiscard(obj, key); }
      else list.push(obj);
      return true;
    },
    get inUse() { return owner.size; },
    stats() {
      const out = {};
      for (const [key, count] of created) out[key] = { created: count, free: (free.get(key) || []).length, inUse: 0, discarded: discarded.get(key) || 0 };
      for (const key of owner.values()) out[key].inUse++;
      return out;
    },
  };
}

// key마다 make()를 한 번만 호출해 결과를 보관한다. (예: 간판 텍스처·재질·지오메트리)
export function createResourceCache() {
  const map = new Map();
  return {
    get(key, make) {
      if (!map.has(key)) map.set(key, make());
      return map.get(key);
    },
    get size() { return map.size; },
    values() { return [...map.values()]; },
  };
}

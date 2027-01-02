// 入口固定，先登記的包在內層。一般擴充只需 after，需攔截時才用 around。
function gameAction(base) {
  let run = base;
  const action = (...args) => run(...args);
  action.current = () => run;
  action.around = build => { run = build(run); };
  action.after = notify => action.around(next => (...args) => {
    const result = next(...args);
    notify(...args);
    return result;
  });
  return action;
}

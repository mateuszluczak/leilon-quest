// Use the same asset list as the map loader, so extra takes need no code change.
export function citizenLines(assets: string[]) {
  const groups: Record<string, string[]> = {};
  for (const path of assets) {
    const match = /^\/audio\/citizens\/([a-z-]+)-\d+\.mp3$/.exec(path);
    if (match) (groups["citizen:"+match[1]] ??= []).push(path.slice("/audio/".length));
  }
  return groups;
}

export function citizenVoice(resident: string | undefined, gender: string, lines: Record<string,string[]>) {
  if (resident === "barracks" || resident === "palisade") {
    const guard = "citizen:guard-"+gender;
    return lines[guard]?.length ? guard : "citizen:guard-male";
  }
  if (resident === "elder") return "citizen:elder";
  if (resident === "adult") {
    const voice="citizen:"+gender;
    return lines[voice]?.length ? voice : "citizen:worker-"+gender;
  }
  if (resident && ["builders_guild","lumberyard","fishery","market"].includes(resident)) {
    return "citizen:worker-"+gender;
  }
}

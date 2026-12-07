export const MAX_APK = 512 * 1024 * 1024;
export function appInput(body) {
  if (!body || typeof body !== 'object') throw new Error('앱 정보가 올바르지 않습니다.');
  const { id, name, package: pkg, version = '', size } = body;
  if (typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id)) throw new Error('파일 식별자가 올바르지 않습니다.');
  if (typeof name !== 'string' || !name.trim() || name.length > 160) throw new Error('파일 이름을 확인해 주세요.');
  if (typeof pkg !== 'string' || !/^[a-zA-Z][\w]*(\.[\w]+)+$/.test(pkg) || pkg.length > 220) throw new Error('Android 패키지 이름을 확인해 주세요.');
  if (typeof version !== 'string' || version.length > 80) throw new Error('앱 버전이 올바르지 않습니다.');
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_APK) throw new Error('APK는 최대 512MB까지 추가할 수 있습니다.');
  return { id, name: name.trim(), package: pkg, version, size };
}
export function preferenceInput(body) {
  if (!body || !['auto', '1', '2', '4'].includes(body.cpus) || !['phone-light', 'light'].includes(body.profile) || !['light', 'dark'].includes(body.theme)) throw new Error('설정값이 올바르지 않습니다.');
  return { cpus: body.cpus, profile: body.profile, theme: body.theme };
}

interface AdapterInfo {
  isFallbackAdapter?: boolean;
  architecture?: string;
  description?: string;
}
interface Adapter {
  isFallbackAdapter?: boolean;
  info?: AdapterInfo;
}

/** Comprova la GPU abans de baixar els pesos, tant al menú com al worker. */
export async function totiGpu() {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<Adapter | null> } }).gpu;
  try {
    const adapter = await gpu?.requestAdapter();
    const info = adapter?.info;
    if (
      !adapter ||
      adapter.isFallbackAdapter ||
      info?.isFallbackAdapter ||
      /swiftshader|llvmpipe|software/i.test([info?.architecture, info?.description].join(' '))
    )
      return null;
    return adapter;
  } catch {
    return null;
  }
}

/**
 * Trình biên dịch production tối ưu tối đa số lượng luồng hệ điều hành (OS threads)
 * cho môi trường shared hosting (cPanel / CloudLinux LVE có giới hạn NPROC thấp).
 *
 * Lưu ý kỹ thuật:
 * - Vite 8 (Rolldown / @rolldown/binding) và Tailwind CSS v4 (@tailwindcss/oxide)
 *   sử dụng đồng thời Tokio runtime và Rayon (Rust).
 * - Nếu không giới hạn ROLLDOWN_WORKER_THREADS, ROLLDOWN_MAX_BLOCKING_THREADS,
 *   TOKIO_WORKER_THREADS và RAYON_NUM_THREADS trước khi nạp Vite, Rolldown sẽ tạo
 *   hàng chục luồng bằng số lõi CPU vật lý của máy chủ, làm cạn giới hạn NPROC trước
 *   khi rayon-core khởi tạo và gây lỗi panic:
 *   "ThreadPoolBuildError { kind: IOError(Os { code: 11, kind: WouldBlock }) }".
 * - Chạy Vite build trực tiếp trong cùng tiến trình Node này (không spawn Node con)
 *   giúp tổng số luồng giữ ở mức thấp nhất (~9 luồng thay vì 64–128+ luồng).
 */

const THREAD_LIMIT_ENV = {
  RAYON_NUM_THREADS: '1',
  RAYON_RS_NUM_CPUS: '1',
  TOKIO_WORKER_THREADS: '1',
  ROLLDOWN_WORKER_THREADS: '1',
  ROLLDOWN_MAX_BLOCKING_THREADS: '1',
  UV_THREADPOOL_SIZE: '1',
  OMP_NUM_THREADS: '1',
  OPENBLAS_NUM_THREADS: '1',
  MKL_NUM_THREADS: '1',
};

for (const [key, fallbackValue] of Object.entries(THREAD_LIMIT_ENV)) {
  if (!process.env[key]) {
    process.env[key] = fallbackValue;
  }
}

const { build } = await import('vite');

await build({
  mode: 'production',
});

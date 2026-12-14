window.addEventListener('load', async () => {
  if (!window.isSecureContext || !/^https?:$/.test(location.protocol)) return
  try {
    await navigator.serviceWorker?.register('./worker.js', { scope: './', updateViaCache: 'none' })
  } catch {}
})

p=r'C:\Cafe_Riel\frontend\src\pages\Reportes.tsx'
s=open(p,encoding='utf-8').read()
marker = "  /* -------------------- cargar resumen -------------------- */"
fn = r"""
  const descargarPdfDiario = async () => {
    setDescargandoPdf(true);
    try {
      const { data } = await api.get('/reportes/ventas-diarias/pdf', {
        params: { fecha },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `reporte-ventas-${fecha}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setDescargandoPdf(false);
    }
  };
"""
if 'const descargarPdfDiario = async' not in s and marker in s:
    s=s.replace(marker, fn + marker, 1)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
    print('ok')
else:
    print('skip', 'fn' in s, marker in s)

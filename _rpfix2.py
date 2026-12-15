p=r'C:\Cafe_Riel\frontend\src\pages\Reportes.tsx'
s=open(p,encoding='utf-8').read()
if 'descargarPdfDiario' in s:
    print('already')
else:
    marker = "  const cargarResumen = useCallback(async (dia: string) => {"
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
    if marker not in s:
        print('NOT FOUND')
    else:
        s=s.replace(marker, fn + marker, 1)
        open(p,'w',encoding='utf-8',newline='\n').write(s)
        print('ok')

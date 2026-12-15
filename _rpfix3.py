p=r'C:\Cafe_Riel\frontend\src\pages\Reportes.tsx'
s=open(p,encoding='utf-8').read()
if 'const descargarPdfDiario = async' in s:
    print('has fn')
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
    s=s.replace(marker, fn + marker, 1)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
    print('inserted')

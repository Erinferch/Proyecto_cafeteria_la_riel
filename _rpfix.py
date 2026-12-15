p=r'C:\Cafe_Riel\frontend\src\pages\Reportes.tsx'
s=open(p,encoding='utf-8').read()

# add state
old = """  const [cargandoResumen, setCargandoResumen] = useState(true);"""
if old in s and 'descargandoPdf' not in s[:s.find(old)+200]:
    s=s.replace(old, old + "\n  const [descargandoPdf, setDescargandoPdf] = useState(false);", 1)
    print('state ok')
else:
    print('state skip')

# add function after criticos memo (or after cargarResumen)
marker = "  const cargarResumen = useCallback(async (dia: string) => {"
if 'descargarPdfDiario' not in s and marker in s:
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
    print('fn ok')
else:
    print('fn skip')

# fix button
s=s.replace(
"""              <button className="btn-sec" onClick={() => void descargarPdfDiario()} disabled={descargandoPdf || cargando}>
                {descargandoPdf ? 'Generando PDF…' : 'Descargar PDF del día'}
              </button>""",
"""              <button className="btn-sec" onClick={() => void descargarPdfDiario()} disabled={descargandoPdf || cargandoResumen}>
                {descargandoPdf ? 'Generando PDF…' : 'Descargar PDF del día'}
              </button>"""
)
open(p,'w',encoding='utf-8',newline='\n').write(s)
print('saved')

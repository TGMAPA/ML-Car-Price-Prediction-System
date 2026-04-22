import { useState, useMemo, useRef, useEffect } from 'react';
import './App.css'
import schema from './assets/model_parameters.json';

const normalize = (value, mean, std) => {
  return (value - mean) / std;
};

function Autocomplete({ label, options, onSelect, error }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const wrapperRef = useRef(null);

  // Detectar click fuera
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const filtered = useMemo(() => {
    if (!query) return options
    return options.filter((o) =>
      o.toLowerCase().includes(query.toLowerCase())
    );
  }, [query, options]);

  return (
    <div ref={wrapperRef} className="relative"> 
      <input
        type="text"
        placeholder={`Buscar ${label}...`}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        className={`w-full bg-gray-900 text-white border rounded-lg px-3 py-2 outline-none
          ${error ? 'border-red-500 ring-1 ring-red-500' : 'border-gray-700 focus:ring-2 focus:ring-indigo-500'}
        `}
      />

      {open && (
        <div className="absolute z-10 mt-1 w-full bg-gray-900 border border-gray-700 rounded-lg shadow-xl max-h-48 overflow-y-auto">
          
          {!query && (
            <div className="p-2 text-xs text-gray-400">
              Escribe para buscar...
            </div>
          )}

          {filtered.length === 0 && (
            <div className="p-2 text-sm text-gray-400">Sin resultados</div>
          )}

          {filtered.map((opt) => (
            <div
              key={opt}
              onClick={() => {
                onSelect(opt);
                setQuery(opt);
                setOpen(false); 
              }}
              className="px-3 py-2 hover:bg-indigo-600 cursor-pointer text-sm text-white"
            >
              {opt}
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="text-red-400 text-xs mt-1">{error}</p>
      )}
    </div>
  );
}

export default function App() {
  const [formData, setFormData] = useState({});
  const [loading, setLoading] = useState(false);
  const [prediction, setPrediction] = useState(null);
  const [errors, setErrors] = useState({});

  const isBooleanField = (key, field) =>
    key === "Turbo" || (field.mean === 0 && field.std === 1 && !field.mapping);

  const handleChange = (key, value) => {
    const field = schema[key];

    // Mapping (categorías)
    if (field.mapping) {
      if (!(value in field.mapping)) {
        setErrors(prev => ({ ...prev, [key]: 'Selección inválida' }));
        return;
      }

      setErrors(prev => ({ ...prev, [key]: null }));
      setFormData(prev => ({ ...prev, [key]: field.mapping[value] }));
      return;
    }

    // Boolean
    if (isBooleanField(key, field)) {
      setErrors(prev => ({ ...prev, [key]: null }));
      setFormData(prev => ({ ...prev, [key]: value }));
    }

    // Numérico
    const numValue = Number(value);

    if (value === '') {
      setErrors(prev => ({ ...prev, [key]: 'Campo requerido' }));
      return;
    }

    if (isNaN(numValue)) {
      setErrors(prev => ({ ...prev, [key]: 'Valor inválido' }));
      return;
    }

    const normalizedValue = normalize(numValue, field.mean, field.std);

    setErrors(prev => ({ ...prev, [key]: null }));
    setFormData(prev => ({ ...prev, [key]: normalizedValue }));
  };

  const isValid = () =>
    Object.keys(schema).every((k) => formData[k] !== undefined);

  const hasErrors = Object.values(errors).some(e => e);

  const sendToModel = async () => {
    if (!isValid() || hasErrors) {
      alert('Corrige los errores antes de continuar');
      return;
    }

    setLoading(true);

    try {
      // URL AWS API Gateway
      const API_URL = "https://06pqivf8ef.execute-api.us-east-1.amazonaws.com/predict";

      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData), 
      });

      if (!response.ok) throw new Error('Error en la respuesta del servidor');

      const data = await response.json();
      setPrediction(data.price); 

    } catch (e) {
      console.error("Error prediciendo:", e);
      alert("Hubo un error al conectar con el modelo.");
    } finally {
      setLoading(false);
    }
  };

  const renderField = (key, field) => {
    if (field.mapping) {
      return (
        <Autocomplete
          label={key}
          options={Object.keys(field.mapping)}
          onSelect={(val) => handleChange(key, val)}
          error={errors[key]}
        />
      );
    }

    if (isBooleanField(key, field)) {
      return (
        <div className="flex items-center justify-center">
          <input
            type="checkbox"
            className="w-5 h-5 accent-indigo-500"
            onChange={(e) => handleChange(key, e.target.checked ? 1 : 0)}
          />
        </div>
      );
    }

    return (
      <>
        <input
          type="number"
          mean={field.mean}
          std={field.std}
          className={`w-full bg-gray-900 text-white border rounded-lg px-3 py-2 outline-none
            ${errors[key]
              ? 'border-red-500 ring-1 ring-red-500'
              : 'border-gray-700 focus:ring-2 focus:ring-indigo-500'}
          `}
          onChange={(e) => handleChange(key, e.target.value)}
        />
        {errors[key] && (
          <p className="text-red-400 text-xs mt-1">{errors[key]}</p>
        )}
      </>
    );
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6 overflow-auto">
      <div className="max-w-5xl mx-auto bg-gray-900 shadow-2xl rounded-2xl p-6 border border-gray-800">
        <h1 className="text-3xl font-bold text-center mb-6">
          Predicción de Precio de Vehículo
        </h1>

        <div className="overflow-auto max-h-[60vh] border border-gray-800 rounded-lg">
          <table className="w-full text-sm">
            <thead className="bg-gray-800 sticky top-0">
              <tr>
                <th className="p-2 text-left text-gray-300">Variable</th>
                <th className="p-2 text-gray-300">Input</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(schema).map(([key, field]) => (
                <tr key={key} className="border-t border-gray-800 hover:bg-gray-800/50">
                  <td className="p-2 font-medium text-gray-200">{key}</td>
                  <td className="p-2">{renderField(key, field)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <button
          onClick={sendToModel}
          disabled={loading || hasErrors}
          className="mt-6 w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl font-semibold shadow-lg transition disabled:opacity-50"
        >
          {loading ? 'Procesando...' : 'Predecir Precio'}
        </button>

        {prediction && (
          <div className="mt-6 text-center">
            <p className="text-lg text-gray-400">Precio estimado</p>
            <p className="text-3xl font-bold text-indigo-400">
              ${prediction.toFixed(2)}
            </p>
          </div>
        )}

        <div className="mt-6">
          <pre className="bg-gray-950 p-3 rounded text-xs overflow-x-auto text-green-400">
            {JSON.stringify(formData, null, 2)}
          </pre>
        </div>
      </div>
    </div>
  );
}
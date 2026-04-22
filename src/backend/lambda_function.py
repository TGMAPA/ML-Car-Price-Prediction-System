import json
import numpy as np

# Cargar el modelo entrenado
# with open('mlp_model_sklearn.pkl', 'rb') as f:
#     model = pickle.load(f)

# Cargar el modelo entrenado
with open('mlp_weights.json', 'r') as f:
    weights = json.load(f)
    # Convertimos a arrays para aprovechar la vectorización
    W = [np.array(w) for w in weights['coefs']]
    B = [np.array(b) for b in weights['intercepts']]

# Cargamos parámetros para des-estandarizar el precio
with open('model_parameters.json', 'r') as f:
    params = json.load(f)

# Guardamos los encabezados en una variable para no repetirlos
CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*', 
    'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
    'Access-Control-Allow-Methods': 'OPTIONS,POST'
}

def lambda_handler(event, context):
    # Interceptar la petición de preflight (OPTIONS) del navegador
    http_method = event.get('httpMethod') or event.get('requestContext', {}).get('http', {}).get('method')
    if http_method == 'OPTIONS':
        return {
            'statusCode': 200,
            'headers': CORS_HEADERS,
            'body': ''
        }

    try:
        # Obtener datos del cuerpo del frontend de forma segura
        body_str = event.get('body')
        if not body_str:
            raise ValueError("El cuerpo de la petición está vacío")
            
        body = json.loads(body_str)
        
        # Convertir diccionario a lista en el orden correcto sin incluir la variable objetivo
        feature_keys = [k for k in params.keys() if k != "Price"]
        features = [body[key] for key in feature_keys]
        
        # Ejecutar la Predicción
        input_array = np.array(features).reshape(1, -1)
        #prediction_z = model.predict(input_array)[0]

        # Capa Oculta 1 (Multiplicación + Sesgo -> Activación ReLU)
        layer1 = np.maximum(0, np.dot(input_array, W[0]) + B[0])
        
        # Capa Oculta 2 (Multiplicación + Sesgo -> Activación ReLU)
        layer2 = np.maximum(0, np.dot(layer1, W[1]) + B[1])
        
        # Capa de Salida (Multiplicación + Sesgo -> Lineal, sin ReLU)
        prediction_z = np.dot(layer2, W[2]) + B[2]
        
        # Extraemos el valor numérico escalar (viene en una matriz 1x1)
        prediction_z = prediction_z[0][0]
        
        # Revertir la estandarización del precio
        p_mean = params["Price"]["mean"]
        p_std = params["Price"]["std"]
        final_price = (prediction_z * p_std) + p_mean
        
        return {
            'statusCode': 200,
            'headers': CORS_HEADERS,
            'body': json.dumps({'price': float(final_price)})
        }
    except Exception as e:
        return {
            'statusCode': 500,
            'headers': CORS_HEADERS,
            'body': json.dumps({'error': str(e)})
        }
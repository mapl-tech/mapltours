import { useCallback, useEffect, useState } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface Language {
  code: string
  name: string
  flag: string
  currency: string
  currencySymbol: string
  rate: number
}

export const languages: Language[] = [
  { code: 'en', name: 'English', flag: '🇺🇸', currency: 'USD', currencySymbol: '$', rate: 1 },
  { code: 'en-gb', name: 'English (UK)', flag: '🇬🇧', currency: 'GBP', currencySymbol: '£', rate: 0.79 },
  { code: 'en-jm', name: 'English (JA)', flag: '🇯🇲', currency: 'JMD', currencySymbol: 'J$', rate: 155.50 },
  { code: 'es', name: 'Español', flag: '🇪🇸', currency: 'EUR', currencySymbol: '€', rate: 0.92 },
  // Spanish for the Americas, in US dollars: the same translations (looked
  // up by the 'es' half of the code) without euros, which nobody from Mexico
  // to Argentina pays in. Prices here are exactly what the card is charged.
  { code: 'es-419', name: 'Español (América)', flag: '🌎', currency: 'USD', currencySymbol: '$', rate: 1 },
  { code: 'fr', name: 'Français', flag: '🇫🇷', currency: 'EUR', currencySymbol: '€', rate: 0.92 },
  { code: 'de', name: 'Deutsch', flag: '🇩🇪', currency: 'EUR', currencySymbol: '€', rate: 0.92 },
  { code: 'pt', name: 'Português', flag: '🇧🇷', currency: 'BRL', currencySymbol: 'R$', rate: 5.05 },
  { code: 'ja', name: '日本語', flag: '🇯🇵', currency: 'JPY', currencySymbol: '¥', rate: 154.50 },
  { code: 'zh', name: '中文', flag: '🇨🇳', currency: 'CNY', currencySymbol: '¥', rate: 7.24 },
  { code: 'ko', name: '한국어', flag: '🇰🇷', currency: 'KRW', currencySymbol: '₩', rate: 1365 },
]

const T: Record<string, Record<string, string>> = {
  es: {
    'Private, not pooled': 'Privado, sin compartir', 'Jamaican drivers and hosts': 'Conductores y anfitriones jamaicanos', 'A person on email': 'Una persona por correo', 'One price per vehicle': 'Un precio por vehiculo', 'One fare for up to 4': 'Una tarifa hasta 4 personas', 'Paid to the people who drive it': 'Pagado a quienes te llevan',
    'Discover': 'Descubre', 'beyond the resort.': 'mas alla del resort.',
    'What is included': 'Que incluye', 'Not included': 'No incluido',
    'What to bring': 'Que llevar', 'Good to know': 'Bueno saberlo',
    'Popular destinations': 'Destinos populares', 'Featured experiences': 'Experiencias destacadas',
    'View all': 'Ver todo', 'Curated for you': 'Seleccionado para ti',
    'More experiences': 'Mas experiencias', 'Trending Now': 'Tendencia ahora',
    'All experiences': 'Todas las experiencias', 'Load more': 'Cargar mas',
    'Add to Trip': 'Agregar al viaje', '✓ Added': '✓ Agregado', '✓ In Trip': '✓ En viaje',
    'Saved': 'Guardados', 'Explore': 'Explorar', 'Profile': 'Perfil', 'Itinerary': 'Itinerario', 'Checkout': 'Pagar',
    'Search destinations': 'Buscar destinos', 'Search destinations, activities...': 'Buscar destinos, actividades...',
    '/person': '/persona', 'From': 'Desde',
    'A Taste of Jamaica': 'Un sabor de Jamaica', 'Food & Culture': 'Comida y cultura',
    'Your Itinerary': 'Tu itinerario', 'experience': 'experiencia', 'experiences': 'experiencias',
    'Add to your trip to see full details and what to bring.': 'Anade a tu viaje para ver todos los detalles y que llevar.', 'Full details, what to bring and group size are in your itinerary.': 'Los detalles, que llevar y el tamano del grupo estan en tu itinerario.', 'Pickup time': 'Hora de recogida', 'When your driver collects you': 'Cuando te recoge tu conductor', 'Applies to your experience': 'Se aplica a tu experiencia', 'Fewer guests': 'Menos huespedes', 'More guests': 'Mas huespedes', 'Pickup and drop-off': 'Recogida y regreso', 'Select your hotel, resort or airport': 'Elige tu hotel, resort o aeropuerto', 'Airports': 'Aeropuertos', 'Hotels & resorts': 'Hoteles y resorts', 'Cruise ports': 'Puertos de crucero', 'We collect you here and bring you back to the same place.': 'Te recogemos aqui y te devolvemos al mismo lugar.', 'Continue to checkout': 'Continuar al pago', 'Flexible cancellation within 48 hrs of booking': 'Cancelacion flexible dentro de 48 horas de la reserva',
    'Remove': 'Eliminar', 'Subtotal': 'Subtotal', 'Service fee': 'Tarifa de servicio', 'Total': 'Total',
    'Review your trip': 'Revisa tu viaje', 'Your details': 'Tus datos', 'Payment': 'Pago',
    'First Name': 'Nombre', 'Last Name': 'Apellido', 'Email': 'Correo', 'Phone': 'Telefono', 'Country': 'Pais',
    'Special Requests': 'Solicitudes especiales', 'Continue to details': 'Continuar a detalles',
    'Continue to payment': 'Continuar al pago', 'Complete booking': 'Completar reserva',
    'Booking Confirmed': 'Reserva confirmada', 'Explore more experiences': 'Explorar mas experiencias',
    'Number of guests': 'Numero de huespedes', 'Applies to all': 'Aplica a todos',
    'Trip date': 'Fecha del viaje', 'All experiences on the same day': 'Todas las experiencias el mismo dia',
    'Choose different dates for each tour': 'Elegir fechas diferentes para cada tour',
    'Use same date for all tours': 'Usar la misma fecha para todos los tours',
    'Activity Waiver & Release': 'Exencion de actividad', 'Browse experiences': 'Explorar experiencias',
    'Your itinerary is empty': 'Tu itinerario esta vacio', 'Order Summary': 'Resumen del pedido',
    'When': 'Cuando', 'Where': 'Donde', 'Who': 'Quien', 'Guests': 'Huespedes', 'Any dates': 'Cualquier fecha',
    'Add a comment...': 'Agregar un comentario...', 'Comments': 'Comentarios', 'Reply': 'Responder',
    'Share': 'Compartir', 'Send': 'Enviar', 'No comments yet. Be the first!': 'Sin comentarios aun. Se el primero!',
    'Why MAPL Tours Jamaica': 'Por que MAPL Tours Jamaica',
    'The authenticity of local culture.': 'La autenticidad de la cultura local.',
    'The comfort of a private driver.': 'La comodidad de un conductor privado.',
    'Flexible cancellation': 'Cancelacion flexible',
    'Contact Us': 'Contactanos', 'Get in touch': 'Ponerse en contacto',
    'more': 'mas',
    // Checkout - Details
    'Select country': 'Seleccionar pais',
    'Transportation Details': 'Detalles de transporte',
    'We\'ll arrange your pickup and return': 'Organizaremos tu recogida y regreso',
    'Pickup Location': 'Lugar de recogida',
    'Drop-off Location': 'Lugar de entrega',
    'Search hotel, resort, or airport...': 'Buscar hotel, resort o aeropuerto...',
    'Same as pickup or different location...': 'Igual que recogida u otra ubicacion...',
    'Secure & encrypted': 'Seguro y encriptado',
    'Your information is protected with 256-bit SSL encryption': 'Tu informacion esta protegida con encriptacion SSL de 256 bits',
    'required': 'requerido',
    'invalid email': 'correo invalido',
    'invalid phone': 'telefono invalido',
    // Checkout - Payment
    'Payment Details': 'Detalles de pago',
    'Complete Booking': 'Completar reserva',
    'Processing...': 'Procesando...',
    'Encrypted & secure': 'Encriptado y seguro',
    'Step': 'Paso',
    'of': 'de',
    'Back': 'Volver',
    'Previous step': 'Paso anterior',
    // Checkout - Review
    'in your Jamaica itinerary': 'en tu itinerario de Jamaica',
    // Checkout - Confirmed
    'Your Jamaican adventure is booked.': 'Tu aventura jamaicana esta reservada.',
    // Concierge section
    'The MAPL Tours Jamaica Experience': 'La experiencia MAPL Tours Jamaica',
    'Build your perfect day in Jamaica.': 'Construye tu dia perfecto en Jamaica.',
    'Pick the experiences you love. We arrange your private driver, host, and full itinerary from door to door.': 'Elige las experiencias que te gusten. Organizamos tu transporte privado, guia e itinerario completo de puerta a puerta.',
    'Choose what excites you': 'Elige lo que te emociona',
    'Browse the tours. Add the ones that speak to you.': 'Explora experiencias creadas por locales. Agrega las que te hablen.',
    'Tell us where you\'re staying': 'Dinos donde te hospedas',
    'Your hotel, villa, or airport. We plan the route, the driver, and the timing.': 'Tu hotel, villa o aeropuerto. Planificamos la ruta, el guia y el transporte.',
    'Show up and enjoy': 'Presentate y disfruta',
    'We pick you up, your host handles the rest, and we bring you back when it\'s done.': 'Te recogemos, tu guia se encarga del resto, y te llevamos de vuelta cuando termine.',
    'Private door-to-door transport': 'Transporte privado puerta a puerta',
    'How it works': 'Como funciona',
    // Transport section
    'Private Transport': 'Transporte privado',
    'Door-to-door service': 'Servicio puerta a puerta',
    'Vehicle rental': 'Alquiler de vehiculo',
    'Fuel': 'Combustible',
    'Transport': 'Transporte',
    'day': 'dia', 'days': 'dias',
    // Profile
    'No upcoming trips. Start exploring!': 'Sin viajes proximos. Comienza a explorar!',
    'Following': 'Siguiendo',
    // Explore
    'Try adjusting your filters': 'Intenta ajustar tus filtros',
    'No experiences found': 'No se encontraron experiencias',
    // Contact
    'We are here to help you plan the perfect Jamaica experience.': 'Estamos aqui para ayudarte a planificar la experiencia perfecta en Jamaica.',
    'Location': 'Ubicacion', 'Hours': 'Horario',
    'Follow us': 'Siguenos',
    'Message Sent': 'Mensaje enviado',
    'Thank you for reaching out.': 'Gracias por comunicarte.',
    'Send us a message': 'Envianos un mensaje',
    'We would love to hear from you': 'Nos encantaria saber de ti',
    'Name': 'Nombre', 'Subject': 'Asunto', 'Message': 'Mensaje',
    'Send Message': 'Enviar mensaje',
    'Secure checkout': 'Pago seguro',
    // Categories
    'Adventure': 'Aventura', 'Nature': 'Naturaleza', 'Music': 'Musica', 'Food': 'Comida', 'Culture': 'Cultura', 'Water': 'Agua',
    // Experience titles
    "Rick's Cafe Cliff Diving & Sunset": 'Salto de Acantilado y Atardecer en Rick\'s Cafe',
    'Sunrise Coffee Trek & Farm Tasting': 'Caminata al Amanecer y Degustacion de Cafe',
    'Reggae Roots: Studio Session & Sound System': 'Raices del Reggae: Sesion de Estudio y Sound System',
    'Jerk Pit Master Class with Devon': 'Clase Magistral de Jerk con Devon',
    "Dunn's River Falls & Hidden Blue Hole": 'Cataratas Dunn\'s River y Blue Hole Secreto',
    'Bob Marley Heritage Pilgrimage': 'Peregrinacion al Patrimonio de Bob Marley',
    'Sunrise Fishing with Local Fishermen': 'Pesca al Amanecer con Pescadores Locales',
    'Rio Grande Bamboo Rafting': 'Rafting en Bambu por el Rio Grande',
    'Seven Mile Beach Snorkel & Rum Punch': 'Snorkel en Seven Mile Beach y Ron',
    'Kingston Street Food & Market Crawl': 'Street Food y Mercados de Kingston',
    'Blue Hole Secret Falls & Rope Swings': 'Blue Hole: Cascadas Secretas y Columpios',
    'Luminous Lagoon Bioluminescent Night Swim': 'Nado Nocturno Bioluminiscente en Luminous Lagoon',
    'Mystic Mountain Bobsled & Rainforest Zipline': 'Bobsled y Tirolesa en Mystic Mountain',
    'Rastafari Indigenous Village Immersion': 'Inmersion en Aldea Rastafari',
    'Reach Falls & Rabbit Hole Cave Swim': 'Cascadas Reach y Nado en Cueva Rabbit Hole',
    'Devon House Patty & Ice Cream Tour': 'Tour de Patties y Helados en Devon House',
    "Gloria's Seafood & Port Royal History Walk": 'Mariscos de Gloria y Caminata Historica en Port Royal',
    'Scotchies Jerk Centre & Rum Bar Crawl': 'Scotchies Jerk Centre y Tour de Bares de Ron',
    "Miss T's Kitchen Cooking Experience": 'Experiencia Culinaria en la Cocina de Miss T',
    // Experience descriptions
    'Jump from legendary cliffs as the sun melts into the Caribbean. The crowd cheers, the rum flows, and the sky turns gold.': 'Salta de acantilados legendarios mientras el sol se funde en el Caribe. La multitud aplaude, el ron fluye y el cielo se torna dorado.',
    "Hike through misty peaks to Jamaica's finest coffee farms. Taste beans straight from the bush at 5,000 feet.": 'Camina por picos brumosos hasta las mejores fincas de cafe de Jamaica. Prueba granos directamente del arbusto a 1,500 metros.',
    'Step inside a real Kingston studio where legends recorded. Feel the bass shake your chest at a neighborhood sound system dance.': 'Entra a un estudio real de Kingston donde grabaron leyendas. Siente el bajo vibrar en tu pecho en un sound system del barrio.',
    'Learn the art of jerk from a third-generation pit master. Season, smoke, and feast on the beach where jerk was born.': 'Aprende el arte del jerk de un maestro de tercera generacion. Sazona, ahuma y festeja en la playa donde nacio el jerk.',
    'Climb 600 feet of cascading falls hand-in-hand, then discover a secret blue hole where locals swim under waterfalls.': 'Escala 180 metros de cascadas tomados de la mano, luego descubre un blue hole secreto donde los locales nadan bajo cascadas.',
    'Walk where Bob walked. From his childhood home to the rock pillow where he meditated. Feel the spirit of One Love.': 'Camina donde camino Bob. Desde su casa de infancia hasta la roca donde meditaba. Siente el espiritu de One Love.',
    "Cast nets at dawn with fishermen who've worked these waters for generations. Cook your catch on the beach.": 'Lanza redes al amanecer con pescadores que han trabajado estas aguas por generaciones. Cocina tu pesca en la playa.',
    'Glide down the Rio Grande on a handmade bamboo raft. Your captain tells stories while the jungle canopy drifts overhead.': 'Deslizate por el Rio Grande en una balsa de bambu artesanal. Tu capitan cuenta historias mientras la selva pasa sobre ti.',
    'Snorkel crystal reefs just offshore, then float in turquoise shallows with a rum punch in hand. Pure Caribbean vibes.': 'Bucea en arrecifes cristalinos cerca de la costa, luego flota en aguas turquesa con un ron en mano. Pura vibra caribena.',
    "Eat your way through Kingston's best-kept secrets. Patties, festivals, mannish water -the real flavors of JA.": 'Come a traves de los mejores secretos de Kingston. Patties, festivals, mannish water -los verdaderos sabores de JA.',
    'Plunge into electric-turquoise limestone pools hidden deep in the jungle. Rope swings, cliff jumps from 6 to 25 feet, and natural waterslides.': 'Sumergete en piscinas de piedra caliza turquesa electrico escondidas en la selva. Columpios, saltos de acantilado de 2 a 8 metros y toboganes naturales.',
    "Swim in water that glows electric blue with every movement. One of only 4 bioluminescent bays on Earth -and Jamaica's is the brightest.": 'Nada en agua que brilla azul electrico con cada movimiento. Una de solo 4 bahias bioluminiscentes en la Tierra -y la de Jamaica es la mas brillante.',
    'Channel your inner Cool Runnings on a gravity-powered bobsled through 3,280 feet of rainforest hairpin turns. Then zipline over the canopy.': 'Canaliza tu Cool Runnings interior en un bobsled a gravedad a traves de 1,000 metros de curvas cerradas en la selva. Luego tirolesa sobre el dosel.',
    'Hike through tropical woodland to a living Rastafari village. Learn hand-drumming, eat communal Ital food, and experience genuine Rastafarian philosophy.': 'Camina por bosques tropicales hasta una aldea Rastafari viva. Aprende percusion, come comida Ital comunal y experimenta la filosofia Rastafari genuina.',
    "Discover Jamaica's prettiest waterfall -a 65-foot cascade into emerald pools. Then drop into the Rabbit Hole, an underwater cave you swim through behind the falls.": 'Descubre la cascada mas bonita de Jamaica -una caida de 20 metros en piscinas esmeralda. Luego sumerge en el Rabbit Hole, una cueva subacuatica detras de las cascadas.',
    "Taste Jamaica's most famous patty at Devon House -flaky, golden, stuffed with spiced beef. Then cool down with their legendary ice cream.": 'Prueba el patty mas famoso de Jamaica en Devon House -hojaldrado, dorado, relleno de carne especiada. Luego refrescate con su legendario helado.',
    "Feast on escovitch fish and festival at Gloria's -the legendary seaside restaurant in Port Royal, once the \"wickedest city on earth.\"": 'Festeja con pescado escovitch y festival en Gloria\'s -el legendario restaurante costero en Port Royal, una vez "la ciudad mas malvada del mundo."',
    "Start at Scotchies -the most famous jerk centre in Jamaica. Then crawl through MoBay's best rum bars tasting overproof and craft cocktails.": 'Comienza en Scotchies -el centro de jerk mas famoso de Jamaica. Luego recorre los mejores bares de ron de MoBay probando overproof y cocteles artesanales.',
    "Cook authentic Jamaican dishes with Miss T -curry goat, oxtail, ackee & saltfish. Her kitchen has been featured on CNN and Anthony Bourdain.": 'Cocina platos jamaicanos autenticos con Miss T -curry de cabra, rabo de toro, ackee y bacalao. Su cocina ha sido presentada en CNN y Anthony Bourdain.',
    // Tags
    'Cliff Diving': 'Salto de Acantilado', 'Sunset': 'Atardecer', 'Live Music': 'Musica en Vivo',
    'Hiking': 'Senderismo', 'Coffee': 'Cafe', 'Sunrise': 'Amanecer',
    'Reggae': 'Reggae', 'Studio Tour': 'Tour de Estudio', 'Sound System': 'Sound System',
    'Jerk Chicken': 'Pollo Jerk', 'Cooking Class': 'Clase de Cocina', 'Beach': 'Playa',
    'Waterfalls': 'Cascadas', 'Swimming': 'Natacion',
    'Bob Marley': 'Bob Marley', 'Heritage': 'Patrimonio', 'Rastafari': 'Rastafari',
    'Fishing': 'Pesca', 'Local Life': 'Vida Local',
    'Rafting': 'Rafting', 'River': 'Rio', 'Scenic': 'Paisajistico',
    'Snorkeling': 'Snorkel', 'Rum Punch': 'Ponche de Ron',
    'Street Food': 'Comida Callejera', 'Markets': 'Mercados', 'Local Eats': 'Comida Local',
    'Cliff Jumping': 'Salto de Acantilado', 'Swimming Holes': 'Pozas Naturales', 'Viral on TikTok': 'Viral en TikTok',
    'Bioluminescence': 'Bioluminiscencia', 'Night Tour': 'Tour Nocturno', 'Bucket List': 'Lista de Deseos',
    'Bobsled': 'Bobsled', 'Zipline': 'Tirolesa', 'Cool Runnings': 'Cool Runnings',
    'Drumming': 'Percusion', 'Ital Food': 'Comida Ital',
    'Waterfall': 'Cascada', 'Cave Swimming': 'Nado en Cueva', 'Hidden Gem': 'Joya Oculta',
    'Patties': 'Patties', 'Ice Cream': 'Helado', 'Devon House': 'Devon House',
    'Escovitch Fish': 'Pescado Escovitch', 'Port Royal': 'Port Royal', 'History': 'Historia',
    'Scotchies': 'Scotchies', 'Rum Tasting': 'Degustacion de Ron', 'Jerk': 'Jerk',
    'Curry Goat': 'Curry de Cabra', 'Ackee & Saltfish': 'Ackee y Bacalao',
    // Footer
    'Discover Jamaica beyond the resort. Private transfers and tours, run by the people who know Jamaica best.': 'Descubre Jamaica mas alla del resort. Experiencias curadas por quienes mejor conocen Jamaica.',
    'Recommended on': 'Recomendado en',
    'Excellent': 'Excelente',
    'Company': 'Empresa', 'Resources': 'Recursos', 'Destinations': 'Destinos', 'Connect': 'Conectar',
    'About': 'Acerca de', 'Careers': 'Carreras', 'Press': 'Prensa', 'Blog': 'Blog',
    'Help Center': 'Centro de Ayuda', 'Safety': 'Seguridad', 'Accessibility': 'Accesibilidad', 'Gift Cards': 'Tarjetas de Regalo',
    // The cookie question (components/ConsentPrompt), asked first of visitors in the UK, the EU and the EEA.
    "Can we use cookies from Google, Meta and Hotjar to see how people use the site, measure our ads, and show our ads to people who have visited? Booking works the same either way.": "¿Podemos usar cookies de Google, Meta y Hotjar para ver cómo se usa el sitio, medir nuestros anuncios y mostrarlos a quienes han visitado el sitio? La reserva funciona igual en ambos casos.", "They are on now.": "Ahora están activadas.", "They are off now.": "Ahora están desactivadas.", "No thanks": "No, gracias", "Yes, that’s fine": "Sí, de acuerdo", "Close": "Cerrar", "Cookie choice": "Elección de cookies", "Measurement and advertising cookies are off, because your browser asks sites not to track you. There is nothing to choose here.": "Las cookies de medición y publicidad están desactivadas porque tu navegador pide a los sitios que no te rastreen. No hay nada que elegir aquí.",
    'Privacy Policy': 'Politica de Privacidad', 'Terms of Service': 'Terminos de Servicio', 'Cookie Preferences': 'Preferencias de Cookies', 'Language and currency': 'Idioma y moneda',
    'All rights reserved.': 'Todos los derechos reservados.',
    'Full day': 'Dia completo',
  },
  fr: {
    'Private, not pooled': 'Privé, jamais partagé', 'Jamaican drivers and hosts': 'Chauffeurs et hôtes jamaïcains', 'A person on email': 'Une vraie personne par e-mail', 'One price per vehicle': 'Un prix par véhicule', 'One fare for up to 4': 'Un seul tarif jusqu’à 4 personnes', 'Paid to the people who drive it': 'Payé à ceux qui vous conduisent',
    'Discover': 'Decouvrez', 'beyond the resort.': 'au-dela du resort.',
    'What is included': 'Ce qui est inclus', 'Not included': 'Non inclus',
    'What to bring': 'Quoi apporter', 'Good to know': 'Bon a savoir',
    'Popular destinations': 'Destinations populaires', 'Featured experiences': 'Experiences en vedette',
    'View all': 'Voir tout', 'Curated for you': 'Selectionne pour vous',
    'More experiences': 'Plus d\'experiences', 'Trending Now': 'Tendance maintenant',
    'All experiences': 'Toutes les experiences', 'Load more': 'Charger plus',
    'Add to Trip': 'Ajouter au voyage', '✓ Added': '✓ Ajoute', '✓ In Trip': '✓ Dans le voyage',
    'Saved': 'Favoris', 'Explore': 'Explorer', 'Profile': 'Profil', 'Itinerary': 'Itineraire', 'Checkout': 'Payer',
    'Search destinations': 'Rechercher des destinations', 'Search destinations, activities...': 'Rechercher des destinations, activites...',
    '/person': '/personne', 'From': 'A partir de',
    'A Taste of Jamaica': 'Un gout de la Jamaique', 'Food & Culture': 'Nourriture et culture',
    'Your Itinerary': 'Votre itineraire', 'Remove': 'Supprimer',
    'Review your trip': 'Revoir votre voyage', 'Your details': 'Vos coordonnees', 'Payment': 'Paiement',
    'First Name': 'Prenom', 'Last Name': 'Nom', 'Email': 'E-mail', 'Phone': 'Telephone', 'Country': 'Pays',
    'Number of guests': 'Nombre d\'invites', 'Trip date': 'Date du voyage',
    'Order Summary': 'Resume de la commande', 'Total': 'Total',
    'Booking Confirmed': 'Reservation confirmee',
    'When': 'Quand', 'Where': 'Ou', 'Who': 'Qui', 'Guests': 'Invites', 'Any dates': 'Toutes les dates',
    'Comments': 'Commentaires', 'Reply': 'Repondre', 'Contact Us': 'Contactez-nous',
    'Why MAPL Tours Jamaica': 'Pourquoi MAPL Tours Jamaica',
    'The authenticity of local culture.': 'L\'authenticite de la culture locale.',
    'The comfort of a private driver.': 'Le confort d\'un chauffeur privé.',
    // Categories
    'Adventure': 'Aventure', 'Nature': 'Nature', 'Music': 'Musique', 'Food': 'Gastronomie', 'Culture': 'Culture', 'Water': 'Nautique',
    // Experience titles
    "Rick's Cafe Cliff Diving & Sunset": 'Plongeon et Coucher de Soleil au Rick\'s Cafe',
    'Sunrise Coffee Trek & Farm Tasting': 'Randonnee Cafe au Lever du Soleil',
    'Reggae Roots: Studio Session & Sound System': 'Racines Reggae: Session Studio et Sound System',
    'Jerk Pit Master Class with Devon': 'Cours de Maitre Jerk avec Devon',
    "Dunn's River Falls & Hidden Blue Hole": 'Chutes Dunn\'s River et Blue Hole Cache',
    'Bob Marley Heritage Pilgrimage': 'Pelerinage Patrimoine Bob Marley',
    'Sunrise Fishing with Local Fishermen': 'Peche au Lever du Soleil avec les Pecheurs',
    'Rio Grande Bamboo Rafting': 'Rafting en Bambou sur le Rio Grande',
    'Seven Mile Beach Snorkel & Rum Punch': 'Plongee a Seven Mile Beach et Rhum',
    'Kingston Street Food & Market Crawl': 'Street Food et Marches de Kingston',
    'Blue Hole Secret Falls & Rope Swings': 'Blue Hole: Cascades Secretes et Balancoires',
    'Luminous Lagoon Bioluminescent Night Swim': 'Baignade Bioluminescente Nocturne a Luminous Lagoon',
    'Mystic Mountain Bobsled & Rainforest Zipline': 'Bobsled et Tyrolienne a Mystic Mountain',
    'Rastafari Indigenous Village Immersion': 'Immersion au Village Rastafari',
    'Reach Falls & Rabbit Hole Cave Swim': 'Cascades Reach et Grotte Rabbit Hole',
    'Devon House Patty & Ice Cream Tour': 'Tour Patties et Glaces a Devon House',
    "Gloria's Seafood & Port Royal History Walk": 'Fruits de Mer chez Gloria et Promenade Historique a Port Royal',
    'Scotchies Jerk Centre & Rum Bar Crawl': 'Scotchies Jerk Centre et Tour des Bars a Rhum',
    "Miss T's Kitchen Cooking Experience": 'Experience Culinaire dans la Cuisine de Miss T',
    // Descriptions
    'Jump from legendary cliffs as the sun melts into the Caribbean. The crowd cheers, the rum flows, and the sky turns gold.': 'Sautez de falaises legendaires tandis que le soleil fond dans les Caraibes. La foule applaudit, le rhum coule et le ciel devient dore.',
    "Hike through misty peaks to Jamaica's finest coffee farms. Taste beans straight from the bush at 5,000 feet.": 'Randonnez a travers les pics brumeux jusqu\'aux meilleures fermes de cafe. Goutez les grains directement du buisson a 1 500 metres.',
    'Step inside a real Kingston studio where legends recorded. Feel the bass shake your chest at a neighborhood sound system dance.': 'Entrez dans un vrai studio de Kingston ou les legendes ont enregistre. Sentez la basse vibrer dans votre poitrine.',
    'Learn the art of jerk from a third-generation pit master. Season, smoke, and feast on the beach where jerk was born.': 'Apprenez l\'art du jerk d\'un maitre de troisieme generation. Assaisonnez, fumez et festoyez sur la plage ou le jerk est ne.',
    'Climb 600 feet of cascading falls hand-in-hand, then discover a secret blue hole where locals swim under waterfalls.': 'Escaladez 180 metres de cascades main dans la main, puis decouvrez un blue hole secret ou les locaux nagent sous les cascades.',
    'Walk where Bob walked. From his childhood home to the rock pillow where he meditated. Feel the spirit of One Love.': 'Marchez la ou Bob a marche. De sa maison d\'enfance au rocher ou il meditait. Ressentez l\'esprit de One Love.',
    "Cast nets at dawn with fishermen who've worked these waters for generations. Cook your catch on the beach.": 'Lancez les filets a l\'aube avec des pecheurs qui travaillent ces eaux depuis des generations. Cuisinez votre prise sur la plage.',
    'Glide down the Rio Grande on a handmade bamboo raft. Your captain tells stories while the jungle canopy drifts overhead.': 'Glissez sur le Rio Grande sur un radeau en bambou fait main. Votre capitaine raconte des histoires tandis que la jungle defile au-dessus.',
    'Snorkel crystal reefs just offshore, then float in turquoise shallows with a rum punch in hand. Pure Caribbean vibes.': 'Plongez dans les recifs cristallins pres de la cote, puis flottez dans les eaux turquoise avec un rhum a la main. Pure ambiance caribeenne.',
    "Eat your way through Kingston's best-kept secrets. Patties, festivals, mannish water -the real flavors of JA.": 'Mangez a travers les meilleurs secrets de Kingston. Patties, festivals, mannish water -les vraies saveurs de JA.',
    'Plunge into electric-turquoise limestone pools hidden deep in the jungle. Rope swings, cliff jumps from 6 to 25 feet, and natural waterslides.': 'Plongez dans des bassins calcaires turquoise electrique caches dans la jungle. Balancoires, sauts de falaise de 2 a 8 metres et toboggans naturels.',
    "Swim in water that glows electric blue with every movement. One of only 4 bioluminescent bays on Earth -and Jamaica's is the brightest.": 'Nagez dans une eau qui brille bleu electrique a chaque mouvement. L\'une des 4 seules baies bioluminescentes sur Terre -et celle de la Jamaique est la plus brillante.',
    'Channel your inner Cool Runnings on a gravity-powered bobsled through 3,280 feet of rainforest hairpin turns. Then zipline over the canopy.': 'Canalisez votre Cool Runnings interieur sur un bobsled a gravite a travers 1 000 metres de virages en epingle dans la foret tropicale.',
    'Hike through tropical woodland to a living Rastafari village. Learn hand-drumming, eat communal Ital food, and experience genuine Rastafarian philosophy.': 'Randonnez a travers les bois tropicaux jusqu\'a un village Rastafari vivant. Apprenez la percussion, mangez de la nourriture Ital communautaire.',
    "Discover Jamaica's prettiest waterfall -a 65-foot cascade into emerald pools. Then drop into the Rabbit Hole, an underwater cave you swim through behind the falls.": 'Decouvrez la plus belle cascade de la Jamaique -une chute de 20 metres dans des bassins emeraude. Puis plongez dans le Rabbit Hole, une grotte sous-marine.',
    "Taste Jamaica's most famous patty at Devon House -flaky, golden, stuffed with spiced beef. Then cool down with their legendary ice cream.": 'Goutez le patty le plus celebre de la Jamaique a Devon House -feuillete, dore, farci de boeuf epice. Puis rafraichissez-vous avec leur glace legendaire.',
    "Feast on escovitch fish and festival at Gloria's -the legendary seaside restaurant in Port Royal, once the \"wickedest city on earth.\"": 'Festoyez avec du poisson escovitch chez Gloria\'s -le legendaire restaurant cotier de Port Royal, autrefois "la ville la plus mechante du monde."',
    "Start at Scotchies -the most famous jerk centre in Jamaica. Then crawl through MoBay's best rum bars tasting overproof and craft cocktails.": 'Commencez chez Scotchies -le centre jerk le plus celebre de la Jamaique. Puis parcourez les meilleurs bars a rhum de MoBay.',
    "Cook authentic Jamaican dishes with Miss T -curry goat, oxtail, ackee & saltfish. Her kitchen has been featured on CNN and Anthony Bourdain.": 'Cuisinez des plats jamaicains authentiques avec Miss T -curry de chevre, queue de boeuf, ackee et morue. Sa cuisine a ete presentee sur CNN.',
    // Tags
    'Cliff Diving': 'Plongeon de Falaise', 'Sunset': 'Coucher de Soleil', 'Live Music': 'Musique Live',
    'Hiking': 'Randonnee', 'Coffee': 'Cafe', 'Sunrise': 'Lever du Soleil',
    'Jerk Chicken': 'Poulet Jerk', 'Cooking Class': 'Cours de Cuisine', 'Beach': 'Plage',
    'Waterfalls': 'Cascades', 'Swimming': 'Baignade',
    'Heritage': 'Patrimoine', 'Fishing': 'Peche', 'Local Life': 'Vie Locale',
    'River': 'Riviere', 'Scenic': 'Panoramique', 'Snorkeling': 'Plongee', 'Rum Punch': 'Punch au Rhum',
    'Street Food': 'Cuisine de Rue', 'Markets': 'Marches', 'Local Eats': 'Cuisine Locale',
    'Cliff Jumping': 'Saut de Falaise', 'Swimming Holes': 'Trous de Baignade', 'Viral on TikTok': 'Viral sur TikTok',
    'Bioluminescence': 'Bioluminescence', 'Night Tour': 'Tour Nocturne', 'Bucket List': 'Liste de Reves',
    'Zipline': 'Tyrolienne', 'Drumming': 'Percussion', 'Ital Food': 'Nourriture Ital',
    'Waterfall': 'Cascade', 'Cave Swimming': 'Baignade en Grotte', 'Hidden Gem': 'Joyau Cache',
    'Ice Cream': 'Glace', 'History': 'Histoire', 'Rum Tasting': 'Degustation de Rhum',
    'Curry Goat': 'Curry de Chevre', 'Ackee & Saltfish': 'Ackee et Morue',
    // Footer
    'Discover Jamaica beyond the resort. Private transfers and tours, run by the people who know Jamaica best.': 'Decouvrez la Jamaique au-dela du resort. Experiences curees par ceux qui connaissent le mieux la Jamaique.',
    'Recommended on': 'Recommande sur', 'Excellent': 'Excellent',
    'Company': 'Entreprise', 'Resources': 'Ressources', 'Destinations': 'Destinations', 'Connect': 'Connexion',
    'About': 'A propos', 'Careers': 'Carrieres', 'Press': 'Presse', 'Blog': 'Blog',
    'Help Center': 'Centre d\'aide', 'Safety': 'Securite', 'Accessibility': 'Accessibilite', 'Gift Cards': 'Cartes Cadeaux',
    // The cookie question (components/ConsentPrompt), asked first of visitors in the UK, the EU and the EEA.
    "Can we use cookies from Google, Meta and Hotjar to see how people use the site, measure our ads, and show our ads to people who have visited? Booking works the same either way.": "Pouvons-nous utiliser des cookies de Google, Meta et Hotjar pour voir comment le site est utilisé, mesurer nos publicités et les montrer aux personnes qui ont visité le site ? La réservation fonctionne de la même façon dans les deux cas.", "They are on now.": "Ils sont actuellement activés.", "They are off now.": "Ils sont actuellement désactivés.", "No thanks": "Non merci", "Yes, that’s fine": "Oui, d’accord", "Close": "Fermer", "Cookie choice": "Choix des cookies", "Measurement and advertising cookies are off, because your browser asks sites not to track you. There is nothing to choose here.": "Les cookies de mesure et de publicité sont désactivés, car votre navigateur demande aux sites de ne pas vous suivre. Il n’y a rien à choisir ici.",
    'Privacy Policy': 'Politique de confidentialite', 'Terms of Service': 'Conditions d\'utilisation', 'Cookie Preferences': 'Preferences de cookies', 'Language and currency': 'Langue et devise',
    'All rights reserved.': 'Tous droits reserves.',
    'Full day': 'Journee complete',
  },
  de: {
    'Private, not pooled': 'Privat, nie geteilt', 'Jamaican drivers and hosts': 'Jamaikanische Fahrer und Gastgeber', 'A person on email': 'Ein Mensch per E-Mail', 'One price per vehicle': 'Ein Preis pro Fahrzeug', 'One fare for up to 4': 'Ein Preis für bis zu 4 Personen', 'Paid to the people who drive it': 'Bezahlt an die, die Sie fahren',
    'Discover': 'Entdecken Sie', 'beyond the resort.': 'jenseits des Resorts.',
    'What is included': 'Was enthalten ist', 'Not included': 'Nicht enthalten',
    'What to bring': 'Was mitbringen', 'Good to know': 'Gut zu wissen',
    'Popular destinations': 'Beliebte Reiseziele', 'Featured experiences': 'Ausgewahlte Erlebnisse',
    'View all': 'Alle anzeigen', 'Add to Trip': 'Zur Reise hinzufugen',
    'Saved': 'Gemerkt', 'Explore': 'Erkunden', 'Checkout': 'Bezahlen', 'Search destinations': 'Reiseziele suchen',
    '/person': '/Person', 'From': 'Ab', 'Itinerary': 'Reiseplan',
    'Your details': 'Ihre Daten', 'Payment': 'Zahlung', 'Total': 'Gesamt',
    'When': 'Wann', 'Where': 'Wo', 'Who': 'Wer', 'Guests': 'Gaste',
    'Comments': 'Kommentare', 'Contact Us': 'Kontaktieren Sie uns',
    // Categories
    'Adventure': 'Abenteuer', 'Nature': 'Natur', 'Music': 'Musik', 'Food': 'Essen', 'Culture': 'Kultur', 'Water': 'Wasser',
    // Experience titles
    "Rick's Cafe Cliff Diving & Sunset": 'Klippenspringen und Sonnenuntergang im Rick\'s Cafe',
    'Sunrise Coffee Trek & Farm Tasting': 'Kaffee-Wanderung bei Sonnenaufgang',
    'Reggae Roots: Studio Session & Sound System': 'Reggae-Wurzeln: Studio-Session und Sound System',
    'Jerk Pit Master Class with Devon': 'Jerk-Meisterkurs mit Devon',
    "Dunn's River Falls & Hidden Blue Hole": 'Dunn\'s River Falls und verstecktes Blue Hole',
    'Bob Marley Heritage Pilgrimage': 'Bob Marley Kulturerbe-Pilgerfahrt',
    'Sunrise Fishing with Local Fishermen': 'Angeln bei Sonnenaufgang mit Fischern',
    'Rio Grande Bamboo Rafting': 'Bambus-Rafting auf dem Rio Grande',
    'Seven Mile Beach Snorkel & Rum Punch': 'Schnorcheln am Seven Mile Beach und Rum Punch',
    'Kingston Street Food & Market Crawl': 'Kingston Street Food und Markttour',
    'Blue Hole Secret Falls & Rope Swings': 'Blue Hole: Geheime Wasserfalle und Seilschaukeln',
    'Luminous Lagoon Bioluminescent Night Swim': 'Biolumineszentes Nachtschwimmen in der Luminous Lagoon',
    'Mystic Mountain Bobsled & Rainforest Zipline': 'Bobfahren und Zipline am Mystic Mountain',
    'Rastafari Indigenous Village Immersion': 'Eintauchen ins Rastafari-Dorf',
    'Reach Falls & Rabbit Hole Cave Swim': 'Reach Falls und Rabbit Hole Hohlenschwimmen',
    'Devon House Patty & Ice Cream Tour': 'Patty- und Eistour im Devon House',
    "Gloria's Seafood & Port Royal History Walk": 'Glorias Meerefruchte und historischer Spaziergang in Port Royal',
    'Scotchies Jerk Centre & Rum Bar Crawl': 'Scotchies Jerk Centre und Rum-Bar-Tour',
    "Miss T's Kitchen Cooking Experience": 'Kocherlebnis in Miss T\'s Kuche',
    // Descriptions
    'Jump from legendary cliffs as the sun melts into the Caribbean. The crowd cheers, the rum flows, and the sky turns gold.': 'Springen Sie von legendaren Klippen, wahrend die Sonne in der Karibik versinkt. Die Menge jubelt, der Rum fliesst und der Himmel wird golden.',
    "Hike through misty peaks to Jamaica's finest coffee farms. Taste beans straight from the bush at 5,000 feet.": 'Wandern Sie durch neblige Gipfel zu Jamaikas besten Kaffeefarmen. Probieren Sie Bohnen direkt vom Busch auf 1.500 Metern.',
    'Step inside a real Kingston studio where legends recorded. Feel the bass shake your chest at a neighborhood sound system dance.': 'Betreten Sie ein echtes Kingston-Studio, in dem Legenden aufgenommen haben. Spuren Sie den Bass in Ihrer Brust.',
    'Learn the art of jerk from a third-generation pit master. Season, smoke, and feast on the beach where jerk was born.': 'Lernen Sie die Kunst des Jerk von einem Meister der dritten Generation. Wurzen, rauchern und festmahlen am Strand, wo Jerk geboren wurde.',
    'Climb 600 feet of cascading falls hand-in-hand, then discover a secret blue hole where locals swim under waterfalls.': 'Klettern Sie 180 Meter kaskadierende Wasserfalle Hand in Hand hinauf, dann entdecken Sie ein geheimes Blue Hole.',
    'Walk where Bob walked. From his childhood home to the rock pillow where he meditated. Feel the spirit of One Love.': 'Gehen Sie, wo Bob ging. Von seinem Kindheitshaus bis zum Felsen, auf dem er meditierte. Spuren Sie den Geist von One Love.',
    "Cast nets at dawn with fishermen who've worked these waters for generations. Cook your catch on the beach.": 'Werfen Sie Netze im Morgengrauen mit Fischern, die diese Gewasser seit Generationen bearbeiten. Kochen Sie Ihren Fang am Strand.',
    'Glide down the Rio Grande on a handmade bamboo raft. Your captain tells stories while the jungle canopy drifts overhead.': 'Gleiten Sie auf einem handgefertigten Bambusfloss den Rio Grande hinunter. Ihr Kapitan erzahlt Geschichten.',
    'Snorkel crystal reefs just offshore, then float in turquoise shallows with a rum punch in hand. Pure Caribbean vibes.': 'Schnorcheln Sie an kristallklaren Riffen, dann treiben Sie in turkisfarbenen Untiefen mit einem Rum Punch. Pur karibisch.',
    "Eat your way through Kingston's best-kept secrets. Patties, festivals, mannish water -the real flavors of JA.": 'Essen Sie sich durch Kingstons bestgehutete Geheimnisse. Patties, Festivals, Mannish Water -die echten Aromen Jamaikas.',
    'Plunge into electric-turquoise limestone pools hidden deep in the jungle. Rope swings, cliff jumps from 6 to 25 feet, and natural waterslides.': 'Tauchen Sie in elektrisch-turkise Kalksteinbecken tief im Dschungel. Seilschaukeln, Klippensprunge und naturliche Wasserrutschen.',
    "Swim in water that glows electric blue with every movement. One of only 4 bioluminescent bays on Earth -and Jamaica's is the brightest.": 'Schwimmen Sie in Wasser, das bei jeder Bewegung elektrisch blau leuchtet. Eine von nur 4 biolumineszenten Buchten der Erde.',
    'Channel your inner Cool Runnings on a gravity-powered bobsled through 3,280 feet of rainforest hairpin turns. Then zipline over the canopy.': 'Kanalisieren Sie Ihr inneres Cool Runnings auf einem Schwerkraft-Bob durch 1.000 Meter Haarnadelkurven im Regenwald.',
    'Hike through tropical woodland to a living Rastafari village. Learn hand-drumming, eat communal Ital food, and experience genuine Rastafarian philosophy.': 'Wandern Sie durch tropischen Wald zu einem lebendigen Rastafari-Dorf. Lernen Sie Trommeln, essen Sie Ital-Essen und erleben Sie echte Rastafari-Philosophie.',
    "Discover Jamaica's prettiest waterfall -a 65-foot cascade into emerald pools. Then drop into the Rabbit Hole, an underwater cave you swim through behind the falls.": 'Entdecken Sie Jamaikas schonsten Wasserfall -eine 20-Meter-Kaskade in smaragdgrune Becken. Dann tauchen Sie in das Rabbit Hole, eine Unterwasserhohle.',
    "Taste Jamaica's most famous patty at Devon House -flaky, golden, stuffed with spiced beef. Then cool down with their legendary ice cream.": 'Probieren Sie Jamaikas beruhmtestes Patty im Devon House -blattrig, golden, gefullt mit gewurztem Rindfleisch. Dann kuhlen Sie sich mit dem legendaren Eis ab.',
    "Feast on escovitch fish and festival at Gloria's -the legendary seaside restaurant in Port Royal, once the \"wickedest city on earth.\"": 'Schlemmen Sie Escovitch-Fisch bei Gloria\'s -dem legendaren Restaurant am Meer in Port Royal, einst "die boshafteste Stadt der Welt."',
    "Start at Scotchies -the most famous jerk centre in Jamaica. Then crawl through MoBay's best rum bars tasting overproof and craft cocktails.": 'Starten Sie bei Scotchies -dem beruhmtesten Jerk-Zentrum Jamaikas. Dann touren Sie durch MoBays beste Rum-Bars.',
    "Cook authentic Jamaican dishes with Miss T -curry goat, oxtail, ackee & saltfish. Her kitchen has been featured on CNN and Anthony Bourdain.": 'Kochen Sie authentische jamaikanische Gerichte mit Miss T -Curry-Ziege, Ochsenschwanz, Ackee und Salzfisch. Ihre Kuche war bei CNN zu sehen.',
    // Tags
    'Cliff Diving': 'Klippenspringen', 'Sunset': 'Sonnenuntergang', 'Live Music': 'Live-Musik',
    'Hiking': 'Wandern', 'Coffee': 'Kaffee', 'Sunrise': 'Sonnenaufgang',
    'Jerk Chicken': 'Jerk-Huhnchen', 'Cooking Class': 'Kochkurs', 'Beach': 'Strand',
    'Waterfalls': 'Wasserfalle', 'Swimming': 'Schwimmen',
    'Heritage': 'Kulturerbe', 'Fishing': 'Angeln', 'Local Life': 'Lokales Leben',
    'River': 'Fluss', 'Scenic': 'Landschaftlich', 'Snorkeling': 'Schnorcheln', 'Rum Punch': 'Rum Punch',
    'Street Food': 'Street Food', 'Markets': 'Markte', 'Local Eats': 'Lokale Kuche',
    'Cliff Jumping': 'Klippenspringen', 'Swimming Holes': 'Badestellen', 'Viral on TikTok': 'Viral auf TikTok',
    'Bioluminescence': 'Biolumineszenz', 'Night Tour': 'Nachttour', 'Bucket List': 'Wunschliste',
    'Zipline': 'Seilrutsche', 'Drumming': 'Trommeln', 'Ital Food': 'Ital-Essen',
    'Waterfall': 'Wasserfall', 'Cave Swimming': 'Hohlenschwimmen', 'Hidden Gem': 'Geheimtipp',
    'Ice Cream': 'Eis', 'History': 'Geschichte', 'Rum Tasting': 'Rum-Verkostung',
    'Curry Goat': 'Curry-Ziege', 'Ackee & Saltfish': 'Ackee und Salzfisch',
    // Footer
    'Discover Jamaica beyond the resort. Private transfers and tours, run by the people who know Jamaica best.': 'Entdecken Sie Jamaika jenseits des Resorts. Kuratierte Erlebnisse von Menschen, die Jamaika am besten kennen.',
    'Recommended on': 'Empfohlen auf', 'Excellent': 'Ausgezeichnet',
    'Company': 'Unternehmen', 'Resources': 'Ressourcen', 'Destinations': 'Reiseziele', 'Connect': 'Verbinden',
    'About': 'Uber uns', 'Careers': 'Karriere', 'Press': 'Presse', 'Blog': 'Blog',
    'Help Center': 'Hilfezentrum', 'Safety': 'Sicherheit', 'Accessibility': 'Barrierefreiheit', 'Gift Cards': 'Geschenkkarten',
    // The cookie question (components/ConsentPrompt), asked first of visitors in the UK, the EU and the EEA.
    "Can we use cookies from Google, Meta and Hotjar to see how people use the site, measure our ads, and show our ads to people who have visited? Booking works the same either way.": "Dürfen wir Cookies von Google, Meta und Hotjar verwenden, um zu sehen, wie die Website genutzt wird, unsere Anzeigen zu messen und sie Personen zu zeigen, die die Website besucht haben? Die Buchung funktioniert in beiden Fällen gleich.", "They are on now.": "Die Cookies sind derzeit eingeschaltet.", "They are off now.": "Die Cookies sind derzeit ausgeschaltet.", "No thanks": "Nein danke", "Yes, that’s fine": "Ja, einverstanden", "Close": "Schließen", "Cookie choice": "Cookie-Auswahl", "Measurement and advertising cookies are off, because your browser asks sites not to track you. There is nothing to choose here.": "Mess- und Werbe-Cookies sind ausgeschaltet, weil Ihr Browser Websites bittet, Sie nicht zu verfolgen. Hier gibt es nichts zu wählen.",
    'Privacy Policy': 'Datenschutz', 'Terms of Service': 'Nutzungsbedingungen', 'Cookie Preferences': 'Cookie-Einstellungen', 'Language and currency': 'Sprache und Währung',
    'All rights reserved.': 'Alle Rechte vorbehalten.',
    'Full day': 'Ganzer Tag',
  },
  pt: {
    'Private, not pooled': 'Privado, sem partilha', 'Jamaican drivers and hosts': 'Motoristas e anfitriões jamaicanos', 'A person on email': 'Uma pessoa por e-mail', 'One price per vehicle': 'Um preço por veículo', 'One fare for up to 4': 'Uma tarifa para até 4 pessoas', 'Paid to the people who drive it': 'Pago a quem te leva',
    'Discover': 'Descubra', 'beyond the resort.': 'alem do resort.',
    'What is included': 'O que esta incluido', 'Not included': 'Nao incluido',
    'What to bring': 'O que levar', 'Good to know': 'Bom saber',
    'Popular destinations': 'Destinos populares', 'Featured experiences': 'Experiencias em destaque',
    'Add to Trip': 'Adicionar a viagem', 'Saved': 'Salvos', 'Explore': 'Explorar', 'Checkout': 'Finalizar',
    '/person': '/pessoa', 'From': 'A partir de', 'Itinerary': 'Roteiro',
    'When': 'Quando', 'Where': 'Onde', 'Who': 'Quem', 'Guests': 'Hospedes',
    'Comments': 'Comentarios', 'Contact Us': 'Contate-nos',
    // Categories
    'Adventure': 'Aventura', 'Nature': 'Natureza', 'Music': 'Musica', 'Food': 'Gastronomia', 'Culture': 'Cultura', 'Water': 'Aquatico',
    // Experience titles
    "Rick's Cafe Cliff Diving & Sunset": 'Mergulho de Penhasco e Por do Sol no Rick\'s Cafe',
    'Sunrise Coffee Trek & Farm Tasting': 'Trilha de Cafe ao Nascer do Sol',
    'Reggae Roots: Studio Session & Sound System': 'Raizes do Reggae: Sessao de Estudio e Sound System',
    'Jerk Pit Master Class with Devon': 'Aula de Mestre Jerk com Devon',
    "Dunn's River Falls & Hidden Blue Hole": 'Cachoeiras Dunn\'s River e Blue Hole Secreto',
    'Bob Marley Heritage Pilgrimage': 'Peregrinacao ao Patrimonio de Bob Marley',
    'Sunrise Fishing with Local Fishermen': 'Pesca ao Amanhecer com Pescadores Locais',
    'Rio Grande Bamboo Rafting': 'Rafting de Bambu no Rio Grande',
    'Seven Mile Beach Snorkel & Rum Punch': 'Snorkel em Seven Mile Beach e Rum',
    'Kingston Street Food & Market Crawl': 'Street Food e Mercados de Kingston',
    'Blue Hole Secret Falls & Rope Swings': 'Blue Hole: Cachoeiras Secretas e Balancos',
    'Luminous Lagoon Bioluminescent Night Swim': 'Nado Noturno Bioluminescente na Luminous Lagoon',
    'Mystic Mountain Bobsled & Rainforest Zipline': 'Bobsled e Tirolesa no Mystic Mountain',
    'Rastafari Indigenous Village Immersion': 'Imersao na Aldeia Rastafari',
    'Reach Falls & Rabbit Hole Cave Swim': 'Cachoeiras Reach e Caverna Rabbit Hole',
    'Devon House Patty & Ice Cream Tour': 'Tour de Patties e Sorvete no Devon House',
    "Gloria's Seafood & Port Royal History Walk": 'Frutos do Mar da Gloria e Caminhada Historica em Port Royal',
    'Scotchies Jerk Centre & Rum Bar Crawl': 'Scotchies Jerk Centre e Tour de Bares de Rum',
    "Miss T's Kitchen Cooking Experience": 'Experiencia Culinaria na Cozinha da Miss T',
    // Footer
    'Discover Jamaica beyond the resort. Private transfers and tours, run by the people who know Jamaica best.': 'Descubra a Jamaica alem do resort. Experiencias curadas por quem melhor conhece a Jamaica.',
    'Recommended on': 'Recomendado em', 'Excellent': 'Excelente',
    'Company': 'Empresa', 'Resources': 'Recursos', 'Destinations': 'Destinos', 'Connect': 'Conectar',
    'About': 'Sobre', 'Careers': 'Carreiras', 'Press': 'Imprensa', 'Blog': 'Blog',
    'Help Center': 'Central de Ajuda', 'Safety': 'Seguranca', 'Accessibility': 'Acessibilidade', 'Gift Cards': 'Cartoes Presente',
    // The cookie question (components/ConsentPrompt), asked first of visitors in the UK, the EU and the EEA.
    "Can we use cookies from Google, Meta and Hotjar to see how people use the site, measure our ads, and show our ads to people who have visited? Booking works the same either way.": "Podemos usar cookies do Google, da Meta e do Hotjar para ver como o site é usado, medir nossos anúncios e mostrá-los a quem já visitou o site? A reserva funciona da mesma forma nos dois casos.", "They are on now.": "Agora estão ativados.", "They are off now.": "Agora estão desativados.", "No thanks": "Não, obrigado", "Yes, that’s fine": "Sim, tudo bem", "Close": "Fechar", "Cookie choice": "Escolha de cookies", "Measurement and advertising cookies are off, because your browser asks sites not to track you. There is nothing to choose here.": "Os cookies de medição e publicidade estão desativados porque o seu navegador pede aos sites que não rastreiem você. Não há nada para escolher aqui.",
    'Privacy Policy': 'Politica de Privacidade', 'Terms of Service': 'Termos de Servico', 'Cookie Preferences': 'Preferencias de Cookies', 'Language and currency': 'Idioma e moeda',
    'All rights reserved.': 'Todos os direitos reservados.',
    'Full day': 'Dia inteiro',
  },
  ja: {
    'Private, not pooled': '完全プライベート、相乗りなし', 'Jamaican drivers and hosts': 'ジャマイカ人のドライバーとホスト', 'A person on email': 'メールには人が返信', 'One price per vehicle': '車両ごとの一律料金', 'One fare for up to 4': '4名まで同一料金', 'Paid to the people who drive it': '運転する人に支払われます',
    'Discover': '発見する', 'beyond the resort.': 'リゾートを超えて。',
    'What is included': '含まれるもの', 'Not included': '含まれないもの',
    'What to bring': '持ち物', 'Good to know': '知っておきたいこと',
    'Popular destinations': '人気の目的地', 'Featured experiences': '注目の体験',
    'Add to Trip': '旅行に追加', 'Saved': '保存済み', 'Explore': '探索', 'Checkout': '精算',
    '/person': '/人', 'From': 'から', 'Itinerary': '旅程',
    'When': 'いつ', 'Where': 'どこ', 'Who': '誰', 'Guests': 'ゲスト',
    'Comments': 'コメント', 'Contact Us': 'お問い合わせ',
    // Categories
    'Adventure': 'アドベンチャー', 'Nature': '自然', 'Music': '音楽', 'Food': 'グルメ', 'Culture': '文化', 'Water': 'マリン',
    // Experience titles
    "Rick's Cafe Cliff Diving & Sunset": 'リックスカフェ クリフダイビング＆サンセット',
    'Sunrise Coffee Trek & Farm Tasting': '日の出コーヒートレック＆農園テイスティング',
    'Reggae Roots: Studio Session & Sound System': 'レゲエルーツ：スタジオセッション＆サウンドシステム',
    'Jerk Pit Master Class with Devon': 'デヴォンのジャークマスタークラス',
    "Dunn's River Falls & Hidden Blue Hole": 'ダンズリバー滝＆隠れたブルーホール',
    'Bob Marley Heritage Pilgrimage': 'ボブ・マーリー遺産巡礼',
    'Sunrise Fishing with Local Fishermen': '地元漁師との日の出フィッシング',
    'Rio Grande Bamboo Rafting': 'リオグランデ竹筏ラフティング',
    'Seven Mile Beach Snorkel & Rum Punch': 'セブンマイルビーチ シュノーケル＆ラムパンチ',
    'Kingston Street Food & Market Crawl': 'キングストン ストリートフード＆マーケット巡り',
    'Blue Hole Secret Falls & Rope Swings': 'ブルーホール 秘密の滝＆ロープスイング',
    'Luminous Lagoon Bioluminescent Night Swim': 'ルミナスラグーン 生物発光ナイトスイム',
    'Mystic Mountain Bobsled & Rainforest Zipline': 'ミスティックマウンテン ボブスレー＆ジップライン',
    'Rastafari Indigenous Village Immersion': 'ラスタファリ村イマージョン体験',
    'Reach Falls & Rabbit Hole Cave Swim': 'リーチフォールズ＆ラビットホール洞窟スイム',
    'Devon House Patty & Ice Cream Tour': 'デヴォンハウス パティ＆アイスクリームツアー',
    "Gloria's Seafood & Port Royal History Walk": 'グロリアのシーフード＆ポートロイヤル歴史散歩',
    'Scotchies Jerk Centre & Rum Bar Crawl': 'スコッチーズ ジャークセンター＆ラムバー巡り',
    "Miss T's Kitchen Cooking Experience": 'ミスTのキッチン料理体験',
    // Footer
    'Discover Jamaica beyond the resort. Private transfers and tours, run by the people who know Jamaica best.': 'リゾートを超えたジャマイカを発見。ジャマイカを最もよく知る人々が厳選した体験。',
    'Recommended on': '推薦', 'Excellent': '優秀',
    'Company': '会社', 'Resources': 'リソース', 'Destinations': '目的地', 'Connect': 'つながる',
    'About': '会社概要', 'Careers': '採用情報', 'Press': 'プレス', 'Blog': 'ブログ',
    'Help Center': 'ヘルプセンター', 'Safety': '安全性', 'Accessibility': 'アクセシビリティ', 'Gift Cards': 'ギフトカード',
    'Privacy Policy': 'プライバシーポリシー', 'Terms of Service': '利用規約', 'Cookie Preferences': 'Cookie設定', 'Language and currency': '言語と通貨',
    'All rights reserved.': '全著作権所有。',
    'Full day': '終日',
  },
  zh: {
    'Private, not pooled': '私人包车，不拼车', 'Jamaican drivers and hosts': '牙买加本地司机与向导', 'A person on email': '邮件由真人回复', 'One price per vehicle': '按车计价', 'One fare for up to 4': '最多4人同一价格', 'Paid to the people who drive it': '付给为你开车的人',
    'Discover': '发现', 'beyond the resort.': '超越度假村。',
    'What is included': '包含内容', 'Not included': '不包含',
    'What to bring': '携带物品', 'Good to know': '温馨提示',
    'Popular destinations': '热门目的地', 'Featured experiences': '精选体验',
    'Add to Trip': '添加到行程', 'Saved': '已保存', 'Explore': '探索', 'Checkout': '结账',
    '/person': '/人', 'From': '起', 'Itinerary': '行程',
    'When': '何时', 'Where': '哪里', 'Who': '谁', 'Guests': '客人',
    'Comments': '评论', 'Contact Us': '联系我们',
    // Categories
    'Adventure': '冒险', 'Nature': '自然', 'Music': '音乐', 'Food': '美食', 'Culture': '文化', 'Water': '水上',
    // Experience titles
    "Rick's Cafe Cliff Diving & Sunset": 'Rick\'s Cafe 悬崖跳水与日落',
    'Sunrise Coffee Trek & Farm Tasting': '日出咖啡徒步与农场品鉴',
    'Reggae Roots: Studio Session & Sound System': '雷鬼之根：录音室体验与音响系统',
    'Jerk Pit Master Class with Devon': 'Devon的牙买加烤肉大师课',
    "Dunn's River Falls & Hidden Blue Hole": 'Dunn\'s River瀑布与隐秘蓝洞',
    'Bob Marley Heritage Pilgrimage': '鲍勃·马利遗产朝圣之旅',
    'Sunrise Fishing with Local Fishermen': '与当地渔民一起日出捕鱼',
    'Rio Grande Bamboo Rafting': '里奥格兰德竹筏漂流',
    'Seven Mile Beach Snorkel & Rum Punch': '七英里海滩浮潜与朗姆酒',
    'Kingston Street Food & Market Crawl': '金斯敦街头美食与市场探索',
    'Blue Hole Secret Falls & Rope Swings': '蓝洞秘密瀑布与绳索秋千',
    'Luminous Lagoon Bioluminescent Night Swim': '发光泻湖生物荧光夜泳',
    'Mystic Mountain Bobsled & Rainforest Zipline': '神秘山雪橇与雨林滑索',
    'Rastafari Indigenous Village Immersion': '拉斯特法里原住民村庄沉浸体验',
    'Reach Falls & Rabbit Hole Cave Swim': 'Reach瀑布与兔子洞洞穴游泳',
    'Devon House Patty & Ice Cream Tour': 'Devon House肉饼与冰淇淋之旅',
    "Gloria's Seafood & Port Royal History Walk": 'Gloria的海鲜与皇家港历史漫步',
    'Scotchies Jerk Centre & Rum Bar Crawl': 'Scotchies烤肉中心与朗姆酒吧巡游',
    "Miss T's Kitchen Cooking Experience": 'Miss T的厨房烹饪体验',
    // Footer
    'Discover Jamaica beyond the resort. Private transfers and tours, run by the people who know Jamaica best.': '发现度假村之外的牙买加。由最了解牙买加的人精选的体验。',
    'Recommended on': '推荐于', 'Excellent': '优秀',
    'Company': '公司', 'Resources': '资源', 'Destinations': '目的地', 'Connect': '联系',
    'About': '关于', 'Careers': '招聘', 'Press': '新闻', 'Blog': '博客',
    'Help Center': '帮助中心', 'Safety': '安全', 'Accessibility': '无障碍', 'Gift Cards': '礼品卡',
    'Privacy Policy': '隐私政策', 'Terms of Service': '服务条款', 'Cookie Preferences': 'Cookie偏好', 'Language and currency': '语言和货币',
    'All rights reserved.': '版权所有。',
    'Full day': '全天',
  },
  ko: {
    'Private, not pooled': '프라이빗, 합승 없음', 'Jamaican drivers and hosts': '자메이카 현지 드라이버와 호스트', 'A person on email': '이메일은 사람이 답합니다', 'One price per vehicle': '차량당 하나의 가격', 'One fare for up to 4': '최대 4인 동일 요금', 'Paid to the people who drive it': '운전하는 사람에게 지급',
    'Discover': '발견하다', 'beyond the resort.': '리조트를 넘어서.',
    'What is included': '포함 사항', 'Not included': '불포함 사항',
    'What to bring': '준비물', 'Good to know': '알아두면 좋아요',
    'Popular destinations': '인기 여행지', 'Featured experiences': '추천 체험',
    'Add to Trip': '여행에 추가', 'Saved': '저장됨', 'Explore': '탐색', 'Checkout': '결제',
    '/person': '/인', 'From': '부터', 'Itinerary': '일정',
    'When': '언제', 'Where': '어디', 'Who': '누구', 'Guests': '손님',
    'Comments': '댓글', 'Contact Us': '문의하기',
    // Categories
    'Adventure': '모험', 'Nature': '자연', 'Music': '음악', 'Food': '맛집', 'Culture': '문화', 'Water': '수상',
    // Experience titles
    "Rick's Cafe Cliff Diving & Sunset": 'Rick\'s Cafe 절벽 다이빙 & 일몰',
    'Sunrise Coffee Trek & Farm Tasting': '일출 커피 트레킹 & 농장 시음',
    'Reggae Roots: Studio Session & Sound System': '레게 뿌리: 스튜디오 세션 & 사운드 시스템',
    'Jerk Pit Master Class with Devon': 'Devon의 저크 마스터 클래스',
    "Dunn's River Falls & Hidden Blue Hole": 'Dunn\'s River 폭포 & 숨겨진 블루홀',
    'Bob Marley Heritage Pilgrimage': '밥 말리 유산 순례',
    'Sunrise Fishing with Local Fishermen': '현지 어부와 함께하는 일출 낚시',
    'Rio Grande Bamboo Rafting': '리오 그란데 대나무 래프팅',
    'Seven Mile Beach Snorkel & Rum Punch': '세븐 마일 비치 스노클링 & 럼 펀치',
    'Kingston Street Food & Market Crawl': '킹스턴 길거리 음식 & 시장 투어',
    'Blue Hole Secret Falls & Rope Swings': '블루홀 비밀 폭포 & 로프 스윙',
    'Luminous Lagoon Bioluminescent Night Swim': '루미너스 라군 생물발광 야간 수영',
    'Mystic Mountain Bobsled & Rainforest Zipline': '미스틱 마운틴 봅슬레이 & 열대우림 짚라인',
    'Rastafari Indigenous Village Immersion': '라스타파리 원주민 마을 몰입 체험',
    'Reach Falls & Rabbit Hole Cave Swim': 'Reach 폭포 & 래빗홀 동굴 수영',
    'Devon House Patty & Ice Cream Tour': 'Devon House 패티 & 아이스크림 투어',
    "Gloria's Seafood & Port Royal History Walk": 'Gloria의 해산물 & 포트 로열 역사 산책',
    'Scotchies Jerk Centre & Rum Bar Crawl': 'Scotchies 저크 센터 & 럼 바 투어',
    "Miss T's Kitchen Cooking Experience": 'Miss T의 주방 요리 체험',
    // Footer
    'Discover Jamaica beyond the resort. Private transfers and tours, run by the people who know Jamaica best.': '리조트를 넘어 자메이카를 발견하세요. 자메이카를 가장 잘 아는 사람들이 엄선한 체험.',
    'Recommended on': '추천', 'Excellent': '우수',
    'Company': '회사', 'Resources': '리소스', 'Destinations': '여행지', 'Connect': '연결',
    'About': '소개', 'Careers': '채용', 'Press': '보도자료', 'Blog': '블로그',
    'Help Center': '고객센터', 'Safety': '안전', 'Accessibility': '접근성', 'Gift Cards': '기프트카드',
    'Privacy Policy': '개인정보처리방침', 'Terms of Service': '이용약관', 'Cookie Preferences': '쿠키 설정', 'Language and currency': '언어 및 통화',
    'All rights reserved.': '모든 권리 보유.',
    'Full day': '종일',
  },
}

interface I18nStore {
  lang: Language
  setLang: (lang: Language) => void
  t: (key: string) => string
  formatPrice: (usdPrice: number) => string
}

/**
 * Raw store. Prefer the `useI18n()` hook below in components — reading this
 * directly during render reintroduces the hydration bug it exists to prevent.
 * Exposed for `.persist.rehydrate()` and non-render access.
 */
export const useI18nStore = create<I18nStore>()(
  persist(
    (set, get) => ({
      lang: languages[0],
      setLang: (lang: Language) => set({ lang }),
      t: (key: string) => {
        const { lang } = get()
        const code = lang.code.split('-')[0]
        return T[code]?.[key] || T[lang.code]?.[key] || key
      },
      formatPrice: (usdPrice: number) => {
        const { lang } = get()
        const converted = Math.round(usdPrice * lang.rate)
        return `${lang.currencySymbol}${converted.toLocaleString()}`
      },
    }),
    {
      name: 'mapl-lang',
      // Don't read localStorage during render, SSR and first client render
      // both use the default (USD/English) so there's no hydration mismatch;
      // LayoutShell rehydrates after mount.
      skipHydration: true,
      // Re-derive the full Language from the persisted code against the
      // CURRENT table, so a stale persisted FX rate / currency symbol can
      // never stick, only the user's chosen `code` is authoritative.
      merge: (persisted, current) => {
        const code = (persisted as { lang?: { code?: string } } | undefined)?.lang?.code
        const fresh = code ? languages.find((l) => l.code === code) : undefined
        return { ...current, ...(persisted as object), lang: fresh ?? current.lang }
      },
    }
  )
)

/**
 * Mount-gated view of the language store. Use this in components.
 *
 * Until the calling component has mounted, `t` returns the English key and
 * `formatPrice` formats in USD — exactly what the server rendered. After
 * mount it switches to the persisted language, as an ordinary state update.
 *
 * The gate is PER COMPONENT rather than a single global flag on purpose.
 * Pages inside a Suspense boundary (/explore) hydrate lazily, well after the
 * root has mounted and rehydrated the store. A global flag, or deferring the
 * rehydrate, still leaves those boundaries rendering Spanish against English
 * server HTML. What React actually requires is that each component's own
 * first render matches the server, whenever that render happens, and only a
 * per-component gate guarantees it.
 */
export function useI18n() {
  const store = useI18nStore()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const { t: storeT, formatPrice: storeFormatPrice } = store
  const t = useCallback(
    (key: string) => (mounted ? storeT(key) : key),
    [mounted, storeT],
  )
  const formatPrice = useCallback(
    (usdPrice: number) =>
      mounted
        ? storeFormatPrice(usdPrice)
        // Must equal the server's output: languages[0] is USD at rate 1.
        : `${languages[0].currencySymbol}${Math.round(usdPrice).toLocaleString()}`,
    [mounted, storeFormatPrice],
  )

  /**
   * Money that is ACTUALLY CHARGED. Always USD, always cents.
   *
   * `formatPrice` converts by a hardcoded rate and swaps the currency symbol,
   * which is fine for browsing an indicative catalogue price. It is wrong for
   * anything on a payment screen: Stripe is created with `currency: 'usd'`
   * and charges USD regardless of the site language, so rendering a payable
   * total as "€182" told the buyer they were paying euros at a rate MAPL
   * invented, and the card was then debited a different number in a different
   * currency. Every figure that forms part of the charge uses this.
   */
  const formatUsd = useCallback(
    (usd: number) =>
      `$${(Number.isFinite(usd) ? usd : 0).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
    [],
  )

  return { ...store, t, formatPrice, formatUsd }
}

// Detect from browser language
export function detectLanguage(): Language {
  if (typeof navigator === 'undefined') return languages[0]
  const bl = navigator.language.toLowerCase()
  const [base, region] = bl.split('-')
  // Spanish from anywhere but Spain is Spanish in dollars, not in euros.
  if (base === 'es' && region && region !== 'es') return languages.find((l) => l.code === 'es-419') ?? languages[0]
  return languages.find((l) => l.code === bl) || languages.find((l) => l.code.split('-')[0] === base) || languages[0]
}

/**
 * The language a first visit opens in, by country. One rule: nobody is shown
 * a currency their country does not use. The table used to put Australia and
 * New Zealand in British pounds, Mexico, Colombia and the rest of Spanish
 * America (and Puerto Rico, which pays in US dollars) in euros, Portugal in
 * Brazilian reais, and Taiwan and Hong Kong in Chinese yuan. A country with
 * no entry here gets English and US dollars, which is what every card is
 * charged in. Anyone can still pick any language from the switcher.
 */
export const COUNTRY_LANGUAGE: Record<string, string> = {
  US: 'en', CA: 'en', AU: 'en', NZ: 'en', TT: 'en', BB: 'en', BS: 'en', PR: 'es-419',
  GB: 'en-gb',
  JM: 'en-jm',
  ES: 'es',
  MX: 'es-419', CO: 'es-419', AR: 'es-419', PE: 'es-419', CL: 'es-419', VE: 'es-419', CU: 'es-419', DO: 'es-419',
  EC: 'es-419', GT: 'es-419', CR: 'es-419', PA: 'es-419', UY: 'es-419', PY: 'es-419', BO: 'es-419', SV: 'es-419', HN: 'es-419', NI: 'es-419',
  FR: 'fr', BE: 'fr',
  DE: 'de', AT: 'de',
  BR: 'pt',
  JP: 'ja',
  CN: 'zh',
  KR: 'ko',
}

// Detect from IP using a same-origin proxy. The browser cannot call
// ipapi.co directly (no CORS headers), so /api/geo forwards server-side.
export async function detectLanguageByIP(): Promise<Language> {
  try {
    const res = await fetch('/api/geo', { signal: AbortSignal.timeout(3000) })
    if (!res.ok) return detectLanguage()
    const data = await res.json()
    const langCode = COUNTRY_LANGUAGE[String(data.country_code ?? '').toUpperCase()] || 'en'
    return languages.find((l) => l.code === langCode) || languages[0]
  } catch {
    return detectLanguage()
  }
}

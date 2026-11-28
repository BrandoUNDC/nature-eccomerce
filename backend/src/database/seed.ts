import bcrypt from 'bcryptjs';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { env } from '../config/env';
import { closePool, ensureDatabaseAndSchema, getPool } from './pool';

async function runSeed(): Promise<void> {
  console.log('Ensuring MySQL database and schema...');
  await ensureDatabaseAndSchema();
  const pool = getPool();

  // 1. Seed initial Admin
  const [adminRows] = await pool.query<RowDataPacket[]>(
    'SELECT id FROM admins WHERE email = ? LIMIT 1',
    [env.ADMIN_INIT_EMAIL]
  );
  if (adminRows.length === 0) {
    const hash = await bcrypt.hash(env.ADMIN_INIT_PASSWORD, 12);
    await pool.query('INSERT INTO admins (email, password_hash, name) VALUES (?, ?, ?)', [
      env.ADMIN_INIT_EMAIL.trim().toLowerCase(),
      hash,
      'Administración Principal',
    ]);
    console.log(`Created initial admin: ${env.ADMIN_INIT_EMAIL}`);
  }

  // 2. Seed Store Settings (Soles S/ and prefix 51 by default)
  const [settingsRows] = await pool.query<RowDataPacket[]>(
    'SELECT id FROM store_settings WHERE id = 1 LIMIT 1'
  );
  if (settingsRows.length === 0) {
    await pool.query(
      `INSERT INTO store_settings
        (id, store_name, store_subtitle, country_code, whatsapp_number, currency_symbol, whatsapp_greeting, pickup_address)
       VALUES (1, ?, ?, '51', '987654321', 'S/', ?, ?)`,
      [
        'Vereda Botica Natural',
        'Extractos puros, despensa orgánica y herbolaria contemporánea de origen peruano.',
        'Hola, deseo realizar el siguiente pedido en Vereda Botica Natural',
        'Av. La Paz 642, Miraflores, Lima',
      ]
    );
    console.log('Initialized default store_settings (S/ · +51).');
  }

  // 3. Seed Curated Categories & Products if catalog is empty
  const [catCountRows] = await pool.query<RowDataPacket[]>(
    'SELECT COUNT(*) AS total FROM categories'
  );
  if (Number(catCountRows[0]?.total ?? 0) === 0) {
    const categories = [
      {
        name: 'Extractos & Aceites',
        slug: 'extractos-aceites',
        description: 'Aceites esenciales y resinas amazónicas prensadas o destiladas en frío.',
      },
      {
        name: 'Mieles & Despensa',
        slug: 'mieles-despensa',
        description: 'Superalimentos crudos, mieles de cosecha estacional y cacao nativo.',
      },
      {
        name: 'Suplementos Minerales',
        slug: 'suplementos-minerales',
        description: 'Fórmulas puras sin excipientes artificiales para equilibrio diario.',
      },
      {
        name: 'Herbolaria & Infusiones',
        slug: 'herbolaria-infusiones',
        description: 'Mezclas botánicas de altura secadas a la sombra en hoja entera.',
      },
    ];

    const categoryIdBySlug = new Map<string, number>();
    for (const cat of categories) {
      const [res] = await pool.query<ResultSetHeader>(
        'INSERT INTO categories (name, slug, description, is_active) VALUES (?, ?, ?, 1)',
        [cat.name, cat.slug, cat.description]
      );
      categoryIdBySlug.set(cat.slug, res.insertId);
    }

    const sampleProducts = [
      {
        categorySlug: 'extractos-aceites',
        name: 'Aceite de Orégano Silvestre',
        slug: 'aceite-oregano-silvestre-30ml',
        presentation: 'Gotero ámbar · 30 ml',
        shortNote: '80% carvacrol natural en base de oliva extra virgen prensada en frío.',
        description:
          'Destilado por arrastre de vapor a partir de hojas de orégano andino cosechado en Arequipa a 2,800 m s. n. m., diluido en proporción óptima sobre aceite de oliva extra virgen de primera prensa.',
        benefits: 'Defensa estacional · Equilibrio digestivo · Alta concentración de carvacrol',
        price: 58.0,
        stock: 14,
        imageUrl: '/uploads/products/aceite-oregano.webp',
        isFeatured: 1,
      },
      {
        categorySlug: 'mieles-despensa',
        name: 'Miel Cruda Multifloral Andina',
        slug: 'miel-cruda-multifloral-500g',
        presentation: 'Frasco vidrio · 500 g',
        shortNote: 'Sin pasteurizar ni ultrafiltrar. Cosecha de floración silvestre en Oxapampa.',
        description:
          'Miel pura extraída en frío directamente de colmenas libres de antibióticos. Conserva intactos su polen nativo, enzimas naturales y notas florales profundas.',
        benefits: 'Energía limpia · Enzimas vivas · Sin azúcares añadidos',
        price: 36.0,
        stock: 4,
        imageUrl: '/uploads/products/miel-multifloral.webp',
        isFeatured: 1,
      },
      {
        categorySlug: 'suplementos-minerales',
        name: 'Citrato de Magnesio Puro',
        slug: 'citrato-magnesio-puro-250g',
        presentation: 'Pote ámbar · 250 g',
        shortNote: 'Polvo micronizado 100% puro, sin saborizantes, edulcorantes ni maltodextrina.',
        description:
          'Citrato de magnesio de alta biodisponibilidad y rápida disolución en agua tibia o fría. Ideal para acompañar el descanso nocturno y la recuperación neuromuscular.',
        benefits: 'Descanso reparador · Relajación muscular · Cero aditivos',
        price: 64.0,
        stock: 19,
        imageUrl: '/uploads/products/magnesio-citrato.webp',
        isFeatured: 1,
      },
      {
        categorySlug: 'herbolaria-infusiones',
        name: 'Infusión Calma de Altura',
        slug: 'infusion-calma-altura-80g',
        presentation: 'Bolsa kraft · 80 g (hoja entera)',
        shortNote: 'Manzanilla dulce, muña serrana, toronjil y flores de lavanda orgánica.',
        description:
          'Mezcla digestiva y relajante elaborada únicamente con flores y hojas enteras secadas lentamente a la sombra para preservar sus aceites esenciales volátiles.',
        benefits: 'Infusión nocturna · Confort digestivo · Sin cafeína',
        price: 29.0,
        stock: 11,
        imageUrl: '/uploads/products/infusion-andina.webp',
        isFeatured: 0,
      },
      {
        categorySlug: 'extractos-aceites',
        name: 'Óleo Resina de Copaiba Amazónica',
        slug: 'oleo-resina-copaiba-50ml',
        presentation: 'Gotero ámbar · 50 ml',
        shortNote: 'Resina pura recolectada de forma sostenible en Madre de Dios.',
        description:
          'Óleo-resina virgen obtenida mediante recolección responsable sin tala. Rica en beta-cariofileno natural, tradicionalmente valorada para el cuidado cutáneo y bienestar articular.',
        benefits: 'Trazabilidad amazónica · Rico en beta-cariofileno · Puro 100%',
        price: 45.0,
        stock: 2,
        imageUrl: '/uploads/products/aceite-copaiba.webp',
        isFeatured: 1,
      },
      {
        categorySlug: 'mieles-despensa',
        name: 'Cacao Criollo Chuncho en Polvo & Nibs',
        slug: 'cacao-criollo-chuncho-300g',
        presentation: 'Envase hermético · 300 g',
        shortNote: 'Cacao nativo de Quillabamba, Cusco, tostado a baja temperatura.',
        description:
          'Variedad ancestral Chuncho de aroma fino y baja acidez. Molido artesanalmente conservando su manteca natural, antioxidantes y teobromina.',
        benefits: 'Alto en flavonoides · Origen Cusco · Sin alcalinizar',
        price: 42.0,
        stock: 0,
        imageUrl: '/uploads/products/cacao-organico.webp',
        isFeatured: 0,
      },
    ];

    for (const p of sampleProducts) {
      const categoryId = categoryIdBySlug.get(p.categorySlug)!;
      await pool.query(
        `INSERT INTO products
          (category_id, name, slug, presentation, short_note, description, benefits, price, stock, image_url, is_featured, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          categoryId,
          p.name,
          p.slug,
          p.presentation,
          p.shortNote,
          p.description,
          p.benefits,
          p.price,
          p.stock,
          p.imageUrl,
          p.isFeatured,
        ]
      );
    }
    console.log('Seeded 4 categories and 6 editorial natural products.');
  }
}

runSeed()
  .then(async () => {
    await closePool();
    console.log('Database seed completed successfully.');
  })
  .catch(async (err) => {
    console.error('Seed failed:', err);
    await closePool();
    process.exit(1);
  });

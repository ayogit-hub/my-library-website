-- 1. خشتەی کتێبەکان و ژیاننامەکان
CREATE TABLE books (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    author VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description TEXT,
    cover_url TEXT,
    parts_count INT DEFAULT 1,
    pdf_urls TEXT[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ئەکتیڤکردنی RLS
ALTER TABLE books ENABLE ROW LEVEL SECURITY;

-- ڕێپێدان بۆ هەموو جۆرە کارپێکردنێک (بۆ هەموو کەس)
CREATE POLICY "Allow public CRUD" 
ON books FOR ALL 
USING (true) 
WITH CHECK (true);

-- ئەگەر RLS کار پێکراوە، لایببە یان ڕێگای گشتی پێبدە
ALTER TABLE books DISABLE ROW LEVEL SECURITY;

-- ڕێپێدان بە هەموو کەس بۆ ئەپڵۆدکردنی فایل لە Storage
CREATE POLICY "Allow Public Upload" 
ON storage.objects FOR INSERT 
WITH CHECK (bucket_id = 'bookstore-media');

CREATE POLICY "Allow Public View" 
ON storage.objects FOR SELECT 
USING (bucket_id = 'bookstore-media');
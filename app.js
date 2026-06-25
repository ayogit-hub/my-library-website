// 1. ڕێکخستنی کلیلەکانی Supabase
const SUPABASE_URL = "https://hepuygskwlghdfueumwj.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_6kCoXX19h1GXV-dLsLeLvg_etutw8QP";

const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// گۆڕاوە گشتییەکان
let allBooks = [];
let currentCategory = 'all';
let selectedBookId = null;

// لۆدکردنی سەرەتایی کاتێک پەیجەکە دەکرێتەوە
document.addEventListener("DOMContentLoaded", () => {
    fetchBooks();
    generatePdfInputs(); 
    setupEventListeners();
});

// فەنکشن بۆ نیشاندانی نامەکان لە ناو پەیجدا لە جیاتی Alert
function showStatus(message, type = 'success') {
    const statusDiv = document.getElementById("uploadStatusMessage");
    if (!statusDiv) return;
    
    statusDiv.innerText = message;
    statusDiv.style.display = "block";
    statusDiv.className = `status-message ${type}`;
    
    if (type === 'success') {
        setTimeout(() => {
            statusDiv.style.display = "none";
        }, 4000);
    }
}

// 2. هێنانی داتاکان لە دەیتابەیسەوە
async function fetchBooks() {
    const { data, error } = await _supabase
        .from('books')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error("کێشە لە هێنانی داتاکان:", error.message);
        return;
    }

    allBooks = data;
    displayBooks(allBooks);
}

// 3. پیشاندانی کتێبەکان لەسەر شاشە
function displayBooks(books) {
    const grid = document.getElementById("booksGrid");
    grid.innerHTML = "";

    if (books.length === 0) {
        grid.innerHTML = "<div class='loading'>هیچ بابەتێک نەدۆزرایەوە.</div>";
        return;
    }

    books.forEach(book => {
        const card = document.createElement("div");
        card.className = "book-card";
        card.onclick = () => openDetailsModal(book);

        let subtitleText = book.author ? book.author : 'بێ نووسەر';
        if (book.category === 'history') {
            subtitleText = "مێژوو و جوگرافیا";
        } else if (book.category === 'biography') {
            subtitleText = "ژیاننامەی کەسایەتی";
        }

        card.innerHTML = `
            <div class="book-cover-wrapper">
                <img src="${book.cover_url}" alt="${book.title}" onerror="this.src='https://placehold.co/300x450?text=No+Image'">
            </div>
            <div class="book-info">
                <h3>${book.title}</h3>
                <p>${subtitleText}</p>
                <span class="badge">${getCategoryName(book.category)}</span>
            </div>
        `;
        grid.appendChild(card);
    });
}

// 4. دروستکردنی داینامیکی تێکست بۆکسەکان بۆ فایلە PDFـەکان
function generatePdfInputs() {
    const cat = document.getElementById("itemCategory").value;
    const container = document.getElementById("pdfInputsContainer");
    container.innerHTML = "";

    if (cat === 'history' || cat === 'biography') return;

    const count = parseInt(document.getElementById("partsCount").value) || 1;
    for (let i = 1; i <= count; i++) {
        const div = document.createElement("div");
        div.className = "form-group";
        div.style.marginTop = "10px";
        div.innerHTML = `
            <label>فایلی PDF - بەشی ${i}:</label>
            <input type="file" class="pdf-file-input" accept=".pdf" required>
        `;
        container.appendChild(div);
    }
}

// گۆڕینی لایبڵەکان بەپێی جۆری دیاریکراو
function toggleFormFields() {
    const cat = document.getElementById("itemCategory").value;
    const titleLabel = document.getElementById("titleLabel");
    const authorGroup = document.getElementById("authorGroup");
    const coverLabel = document.getElementById("coverLabel");
    const pdfSection = document.getElementById("pdfSection");
    const itemTitle = document.getElementById("itemTitle");

    const statusDiv = document.getElementById("uploadStatusMessage");
    if (statusDiv) statusDiv.style.display = "none";

    if (cat === "history" || cat === "biography") { 
        titleLabel.innerText = cat === "biography" ? "ناوی کەسایەتیەکە:" : "ناوی بابەتەکە:";
        itemTitle.placeholder = cat === "biography" ? "بۆ نموونە: مەحوی" : "بۆ نموونە: شێخ مەحمودی حەفید";
        coverLabel.innerText = "وێنەی کەسایەتیەکە:";
        authorGroup.style.display = "none";  
        pdfSection.style.display = "none";   
    } else {
        titleLabel.innerText = "ناوی کتێب:";
        itemTitle.placeholder = "بۆ نموونە: مەلەک تاوس";
        coverLabel.innerText = "وێنەی بەرگی کتێب:";
        authorGroup.style.display = "block"; 
        pdfSection.style.display = "block";  
    }
    generatePdfInputs();
}

// 5. بڵاوکردنەوە و پۆستکردنی نوێ (Upload)
document.getElementById("uploadForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = e.target.querySelector(".btn-submit");
    submitBtn.innerText = "چاوەڕوانبە... بابەتەکە بڵاودەبێتەوە";
    submitBtn.disabled = true;

    const statusDiv = document.getElementById("uploadStatusMessage");
    if (statusDiv) statusDiv.style.display = "none";

    try {
        const category = document.getElementById("itemCategory").value;
        const title = document.getElementById("itemTitle").value;
        const isNoPdfCat = (category === "history" || category === "biography");
        const author = isNoPdfCat ? "" : document.getElementById("itemAuthor").value;
        const description = document.getElementById("itemDescription").value;
        
        let partsCount = 0;
        let pdfUrls = [];

        if (!isNoPdfCat) {
            partsCount = parseInt(document.getElementById("partsCount").value) || 1;
            const pdfElements = document.querySelectorAll(".pdf-file-input");
            
            for (let i = 0; i < pdfElements.length; i++) {
                const pdfFile = pdfElements[i].files[0];
                if (pdfFile) {
                    const fileName = `${Date.now()}_part_${i+1}.pdf`;
                    const { error } = await _supabase.storage
                        .from('bookstore-media')
                        .upload(`pdfs/${fileName}`, pdfFile);
                    
                    if (error) throw error;
                    const url = `${SUPABASE_URL}/storage/v1/object/public/bookstore-media/pdfs/${fileName}`;
                    pdfUrls.push(url);
                }
            }
        }
        
        const coverFile = document.getElementById("itemCover").files[0];
        let coverUrl = "";
        if (coverFile) {
            const fileExt = coverFile.name.split('.').pop();
            const fileName = `${Date.now()}_media.${fileExt}`;
            const { error } = await _supabase.storage
                .from('bookstore-media')
                .upload(`covers/${fileName}`, coverFile);
            
            if (error) throw error;
            coverUrl = `${SUPABASE_URL}/storage/v1/object/public/bookstore-media/covers/${fileName}`;
        }

        const { error: insertError } = await _supabase
            .from('books')
            .insert([{
                title, author, category, description, cover_url: coverUrl, parts_count: partsCount, pdf_urls: pdfUrls
            }]);

        if (insertError) throw insertError;

        showStatus("بابەتەکە بە سەرکەوتوویی بڵاوکرایەوە!", "success");
        
        setTimeout(() => {
            closeModal('uploadModal');
            document.getElementById("uploadForm").reset();
            toggleFormFields(); 
            fetchBooks();
        }, 1500);

    } catch (err) {
        showStatus("خەلەلێک ڕوویدا: " + err.message, "error");
    } finally {
        submitBtn.innerText = "بڵاوکردنەوە";
        submitBtn.disabled = false;
    }
});

// 6. کردنەوەی مۆدێلی زانیارییەکان بە قەبارەی گەورە
function openDetailsModal(book) {
    selectedBookId = book.id;
    document.getElementById("detailCover").src = book.cover_url;
    document.getElementById("detailTitle").innerText = book.title;
    
    const isNoPdfCat = (book.category === "history" || book.category === "biography");

    if (book.category === "history") {
        document.getElementById("detailAuthor").innerText = "بابەتی مێژوویی و جوگرافیا";
    } else if (book.category === "biography") {
        document.getElementById("detailAuthor").innerText = "ژیاننامەی کەسایەتی";
    } else {
        document.getElementById("detailAuthor").innerText = book.author ? `نووسەر: ${book.author}` : "بێ نووسەر";
    }
    
    document.getElementById("detailCategory").innerText = getCategoryName(book.category);
    document.getElementById("detailDescription").innerText = book.description || "هیچ زانیارییەک نەنووسراوە.";

    const pdfContainer = document.getElementById("detailPdfLinks");
    pdfContainer.innerHTML = "";
    
    if (!isNoPdfCat && book.pdf_urls && book.pdf_urls.length > 0) {
        book.pdf_urls.forEach((url, index) => {
            const a = document.createElement("a");
            a.href = url;
            a.target = "_blank";
            a.className = "pdf-link";
            a.innerHTML = `<i class="fas fa-file-pdf"></i> داگرتن یان خوێندنەوەی بەشی ${index + 1}`;
            pdfContainer.appendChild(a);
        });
    } else if (isNoPdfCat) {
        pdfContainer.innerHTML = `<p style='color:#777; font-size:0.9rem;'><i class='fas fa-info-circle'></i> ئەم بابەتە ${getCategoryName(book.category)}ـە و تەنها پێکهاتووە لە دەق و وێنە.</p>`;
    } else {
        pdfContainer.innerHTML = "<p style='color:#777; font-size:0.9rem;'>ئەم کتێبە فایلی PDFی لەگەڵ نییە.</p>";
    }

    document.getElementById("btnDelete").onclick = () => deleteBook(book.id);
    document.getElementById("btnEdit").onclick = () => editBook(book);

    openModal('detailsModal');
}

// 7. سڕینەوەی بابەت (Delete)
// 7. سڕینەوەی بابەت (Delete) - گۆڕدرا بۆ بەکارهێنانی مۆدێلی ناو پەیج
function deleteBook(id) {
    // نیشاندانی بەشی پشتڕاستکردنەوە لە ناو مۆدێلەکە
    document.getElementById("adminActionsContainer").style.display = "none";
    document.getElementById("deleteConfirmSection").style.display = "block";
}

async function confirmDeleteBook() {
    const statusDiv = document.getElementById("detailsStatusMessage");
    const { error } = await _supabase.from('books').delete().eq('id', selectedBookId);
    
    if (error) {
        statusDiv.innerText = "کێشەیەک ڕوویدا: " + error.message;
        statusDiv.style.display = "block";
        statusDiv.className = "status-message error";
    } else {
        closeModal('detailsModal');
        fetchBooks();
        // گەڕاندنەوەی دۆخی ئاسایی مۆدێلەکە
        cancelDeleteBook();
    }
}

function cancelDeleteBook() {
    document.getElementById("deleteConfirmSection").style.display = "none";
    document.getElementById("adminActionsContainer").style.display = "flex";
}

// 8. دەستکاریکردنی بابەت (Edit) - گۆڕدرا بۆ بەکارهێنانی ئینپووتی ناو مۆدێل
// 8. دەستکاریکردنی بابەت (Edit)
function editBook(book) {
    document.getElementById("adminActionsContainer").style.display = "none";
    document.getElementById("editSection").style.display = "block";
    
    // پڕکردنەوەی ئینپووتەکان بە داتای ئێستا
    document.getElementById("editTitleInput").value = book.title;
    document.getElementById("editAuthorInput").value = book.author || "";
    document.getElementById("editDescInput").value = book.description || "";
}

async function saveBookEdit() {
    const statusDiv = document.getElementById("detailsStatusMessage");
    const newTitle = document.getElementById("editTitleInput").value;
    const newAuthor = document.getElementById("editAuthorInput").value;
    const newDesc = document.getElementById("editDescInput").value;
    const coverFile = document.getElementById("editCoverInput").files[0];
    
    let updateData = { title: newTitle, author: newAuthor, description: newDesc };

    // ئەگەر وێنەی نوێ هەبێت، سەرەتا ئەپلۆدی بکە
    if (coverFile) {
        const fileName = `${Date.now()}_media.jpg`;
        const { error: uploadError } = await _supabase.storage
            .from('bookstore-media')
            .upload(`covers/${fileName}`, coverFile);
            
        if (uploadError) return alert("کێشە لە ئەپلۆدی وێنە: " + uploadError.message);
        
        updateData.cover_url = `${SUPABASE_URL}/storage/v1/object/public/bookstore-media/covers/${fileName}`;
    }

    const { error } = await _supabase
        .from('books')
        .update(updateData)
        .eq('id', selectedBookId);

    if (error) {
        statusDiv.innerText = "سەرکەوتوو نەبوو: " + error.message;
        statusDiv.style.display = "block";
    } else {
        closeModal('detailsModal');
        fetchBooks();
        cancelBookEdit();
    }
}

function cancelBookEdit() {
    document.getElementById("editSection").style.display = "none";
    document.getElementById("adminActionsContainer").style.display = "flex";
    document.getElementById("detailsStatusMessage").style.display = "none";
}

// 9. گەڕان و فلتەرکردن
function setupEventListeners() {
    document.getElementById("searchInput").addEventListener("input", (e) => {
        const text = e.target.value.toLowerCase();
        const filtered = allBooks.filter(b => 
            b.title.toLowerCase().includes(text) || 
            (b.author && b.author.toLowerCase().includes(text))
        );
        displayBooks(filtered);
    });

    const catButtons = document.querySelectorAll(".cat-btn");
    catButtons.forEach(btn => {
        btn.addEventListener("click", (e) => {
            catButtons.forEach(b => b.classList.remove("active"));
            e.target.classList.add("active");
            
            currentCategory = e.target.getAttribute("data-cat");
            if (currentCategory === "all") {
                displayBooks(allBooks);
            } else {
                const filtered = allBooks.filter(b => b.category === currentCategory);
                displayBooks(filtered);
            }
        });
    });
}

function getCategoryName(key) {
    const cats = {
        biography: "👤 ژیاننامە",
        story: "✍️ کورتە چیرۆک و ڕۆمان",
        economy: "📈 ئابووری و دارایی",
        psychology: "🧠 گەشەپێدانی مرۆیی و دەروونناسی",
        history: "📜 مێژوو و جوگرافیا",
        religion: "🕌 ئاینی و فەلسەفە",
        tech: "💻 تەکنەلۆژیا و زانست",
        law: "⚖️ یاسا و ڕامیاری",
        literature: "🎨 ئەدەب و شیعر"
    };
    return cats[key] || key;
}

function openModal(id) { document.getElementById(id).style.display = "flex"; }
function closeModal(id) { document.getElementById(id).style.display = "none"; }





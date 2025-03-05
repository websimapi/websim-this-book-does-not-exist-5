const { useState, useEffect, useRef } = React;
const { createRoot } = ReactDOM;

const App = () => {
  const [books, setBooks] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [peersCount, setPeersCount] = useState(0);
  const roomRef = useRef(null);
  const [creatorUsername, setCreatorUsername] = useState('');
  
  useEffect(() => {
    async function initializeRoom() {
      // Initialize websocket connection
      roomRef.current = new WebsimSocket();
      
      // Get creator username
      const creator = await window.websim.getCreatedBy();
      setCreatorUsername(creator.username);
      
      // Set up peer subscription
      roomRef.current.party.subscribe((peers) => {
        setPeersCount(Object.keys(peers).length);
      });
      
      // Subscribe to book collection
      roomRef.current.collection('book').subscribe((bookList) => {
        // Sort books by creation date descending (newest first)
        const sortedBooks = [...bookList].sort((a, b) => 
          new Date(b.created_at) - new Date(a.created_at)
        );
        setBooks(sortedBooks);
      });
    }
    
    initializeRoom();
  }, []);
  
  return (
    <div className="app-container">
      <header className="app-header">
        <h1 className="app-title">This Book Does Not Exist</h1>
        <p className="app-subtitle">Generate fictional books that have never been written</p>
        <div className="online-status">
          <span className="status-dot"></span>
          <span className="status-text">{peersCount} {peersCount === 1 ? 'person' : 'people'} browsing</span>
        </div>
      </header>
      
      <BookGenerator 
        roomRef={roomRef} 
        isGenerating={isGenerating} 
        setIsGenerating={setIsGenerating} 
      />
      
      <BookGallery 
        books={books} 
        isGenerating={isGenerating} 
      />
    </div>
  );
};

const BookGenerator = ({ roomRef, isGenerating, setIsGenerating }) => {
  const [formData, setFormData] = useState({
    title: '',
    author: '',
    genre: '',
    keywords: '',
  });
  
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (isGenerating) return;
    
    setIsGenerating(true);
    
    try {
      // Generate book content using LLM
      const bookContent = await generateBookContent(formData);
      
      // Generate book cover using the generated content
      const coverUrl = await generateBookCover(bookContent);
      
      // Save to database
      await roomRef.current.collection('book').create({
        ...formData,
        description: bookContent.description,
        synopsis: bookContent.synopsis,
        coverUrl: coverUrl,
      });
      
      // Clear form
      setFormData({
        title: '',
        author: '',
        genre: '',
        keywords: '',
      });
      
    } catch (error) {
      console.error('Error generating book:', error);
      alert('Failed to generate book. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };
  
  // Function to generate book content using LLM
  const generateBookContent = async (bookInfo) => {
    const prompt = `
    Create a fictional book based on the following information:
    Title: ${bookInfo.title || "[User didn't specify]"}
    Author: ${bookInfo.author || "[User didn't specify]"}
    Genre: ${bookInfo.genre || "[User didn't specify]"}
    Keywords: ${bookInfo.keywords || "[User didn't specify]"}
    
    Please generate a short book description (2-3 sentences) and a longer synopsis (1-2 paragraphs).
    Respond with JSON following this schema:
    {
      "description": "Short description here",
      "synopsis": "Longer synopsis here"
    }
    `;
    
    const completion = await websim.chat.completions.create({
      messages: [
        {
          role: "user",
          content: prompt
        }
      ],
      json: true
    });
    
    return JSON.parse(completion.content);
  };
  
  // Function to generate book cover using the second LLM call
  const generateBookCover = async (bookContent) => {
    const coverPrompt = `A professional book cover for a book with the following description: ${bookContent.description}. The cover should be eye-catching, creative, and suitable for publication.`;
    
    const result = await websim.imageGen({
      prompt: coverPrompt,
      aspect_ratio: "2:3"
    });
    
    return result.url;
  };
  
  return (
    <div className="book-generator">
      <h2 className="form-title">Generate a New Book</h2>
      <form onSubmit={handleSubmit}>
        <div className="form-section">
          <div className="input-group">
            <label className="input-label" htmlFor="title">Book Title (optional)</label>
            <input
              type="text"
              id="title"
              name="title"
              className="text-input"
              value={formData.title}
              onChange={handleChange}
              placeholder="Leave blank for AI to suggest"
            />
          </div>
          
          <div className="input-group">
            <label className="input-label" htmlFor="author">Author Name (optional)</label>
            <input
              type="text"
              id="author"
              name="author"
              className="text-input"
              value={formData.author}
              onChange={handleChange}
              placeholder="Leave blank for AI to suggest"
            />
          </div>
          
          <div className="input-group">
            <label className="input-label" htmlFor="genre">Genre (optional)</label>
            <input
              type="text"
              id="genre"
              name="genre"
              className="text-input"
              value={formData.genre}
              onChange={handleChange}
              placeholder="e.g., Sci-Fi, Romance, Mystery"
            />
          </div>
          
          <div className="input-group">
            <label className="input-label" htmlFor="keywords">Keywords/Themes (optional)</label>
            <input
              type="text"
              id="keywords"
              name="keywords"
              className="text-input"
              value={formData.keywords}
              onChange={handleChange}
              placeholder="e.g., space travel, love, betrayal"
            />
          </div>
        </div>
        
        <button 
          type="submit" 
          className="generate-button"
          disabled={isGenerating}
        >
          {isGenerating ? 'Generating...' : 'Generate Book'}
        </button>
      </form>
    </div>
  );
};

const BookGallery = ({ books, isGenerating }) => {
  if (books.length === 0 && !isGenerating) {
    return (
      <div className="gallery">
        <p style={{ textAlign: 'center', gridColumn: '1 / -1', padding: '2rem' }}>
          No books generated yet. Be the first to create one!
        </p>
      </div>
    );
  }
  
  return (
    <div>
      <h2 className="form-title">Book Gallery</h2>
      
      {isGenerating && (
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Generating a new book...</p>
        </div>
      )}
      
      <div className="gallery">
        {books.map((book) => (
          <BookCard key={book.id} book={book} />
        ))}
      </div>
    </div>
  );
};

const BookCard = ({ book }) => {
  const creationDate = new Date(book.created_at).toLocaleDateString();
  
  return (
    <div className="book-card">
      <img 
        src={book.coverUrl} 
        alt={`Cover for ${book.title}`} 
        className="book-cover"
      />
      <div className="book-info">
        <h3 className="book-title">{book.title}</h3>
        <p className="book-author">by {book.author}</p>
        <p className="book-description">{book.description}</p>
        
        <div className="book-meta">
          <span>{book.genre}</span>
          <span>{creationDate}</span>
        </div>
        
        <div className="creator-info">
          <img 
            src={`https://images.websim.ai/avatar/${book.username}`} 
            alt={`Avatar of ${book.username}`}
            className="user-avatar"
          />
          Created by {book.username}
        </div>
      </div>
    </div>
  );
};

const container = document.getElementById('root');
const root = createRoot(container);
root.render(<App />);


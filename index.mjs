import express from 'express';
import bcrypt from 'bcrypt';
import mysql from 'mysql2/promise';
import session from 'express-session';

const app = express();
app.set('view engine', 'ejs');
app.use(express.static('public'));
app.use(express.urlencoded({extended:true}));

app.set('trust proxy', 1); 
app.use(session({
  secret: 'keyboard cat',
  resave: false,
  saveUninitialized: true
}))

const pool = mysql.createPool({
    host: "qn0cquuabmqczee2.cbetxkdyhwsb.us-east-1.rds.amazonaws.com",
    user: "tpjcy4v8vlm5z2k4",
    password: "jq8ymslmnpy6ovr2",
    database: "yb96ih654ow9fn4x",
    connectionLimit: 10,
    waitForConnections: true
});

function isAuthenticated(req, res, next) {
    if (req.session.authenticated) {
        next();
    } else {
        res.redirect('/');
    }
}

app.get('/', (req, res) => {
    res.render('login');
});

app.post('/login', async(req, res) => {
    let username = req.body.username;
    let password = req.body.password;

    let passwordHash = "";

    let sql = `SELECT *
            FROM admin
            WHERE username = ?`;

    const [rows] = await pool.query(sql, [username]);
    if(rows.length > 0){
        passwordHash = rows[0].password;
    }
    let match = await bcrypt.compare(password, passwordHash);

    if(match){
        req.session.authenticated = true;
        res.render('home');
    }else{
        res.redirect('/');
    }
});

app.get('/home', isAuthenticated, (req, res) => {
    res.render('home');
});

app.post('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/');
});

app.get('/authors', isAuthenticated, async (req, res) => {
    let sql = `SELECT authorId, firstName, lastName 
            FROM authors
            ORDER BY lastName`;
    const [rows] = await pool.query(sql);
    res.render('authors', {rows});
});

app.get('/updateAuthor', isAuthenticated, async (req, res) => {
    let authorId = req.query.authorId;
    let sql = `SELECT *, DATE_FORMAT(dob, '%Y-%m-%d') ISOdob, DATE_FORMAT(dob, '%M %D, %Y') prettyDob
            FROM authors
            WHERE authorId = ?`;
    const [rows] = await pool.query(sql, [authorId]);
    res.render('updateAuthor', {rows});
});

app.get('/deleteAuthor', isAuthenticated, async (req, res) => {
    let authorId = req.query.authorId;
    let sql = `DELETE 
            FROM authors 
            WHERE authorId = ?`;
    const [rows] = await pool.query(sql, [authorId]);
    res.redirect('/authors');
});

app.get('/quotes', isAuthenticated, async (req, res) => {
    let sql = `SELECT quote, quoteId 
            FROM quotes
            ORDER BY quoteId`;
    const [rows] = await pool.query(sql);
    res.render('quotes', {rows});
});

app.get('/updateQuote', isAuthenticated, async (req, res) => {
    let quoteId = req.query.quoteId;
    let sql = `SELECT quote, likes, category, quoteId, authorId, firstName, lastName
            FROM quotes
            NATURAL JOIN authors
            WHERE quoteId = ?`;
    let authorsSql = "SELECT authorId, firstName, lastName FROM authors ORDER BY lastName, firstName";
    let categoriesSql = "SELECT DISTINCT category FROM quotes ORDER BY category";
    const [authors] = await pool.query(authorsSql);
    const [categories] = await pool.query(categoriesSql);
    const [rows] = await pool.query(sql, [quoteId]);
    res.render('updateQuote', {rows, authors, categories});
});

app.get('/deleteQuote', isAuthenticated, async (req, res) => {
    let authorId = req.query.quoteId;
    let sql = `DELETE 
            FROM quotes 
            WHERE quoteId = ?`;
    const [rows] = await pool.query(sql, [authorId]);
    res.redirect('/authors');
});

app.get('/addAuthor', isAuthenticated, (req, res) => {
    res.render('addAuthor');
});

app.post('/addAuthor', async(req, res) => {
    let firstName = req.body.firstName;
    let lastName = req.body.lastName;
    let dob = req.body.dob;
    let bio = req.body.biography;
    let sex = req.body.sex;

    let sql = `INSERT INTO authors (firstName, lastName, dob, biography, sex) 
            VALUES (?, ?, ?, ?, ?)`;
    const[rows] = await pool.query(sql, [firstName, lastName, dob, bio, sex])
});

app.get('/addQuote', isAuthenticated, async(req, res) => {
    try {
        let authorsSql = "SELECT authorId, firstName, lastName FROM authors ORDER BY lastName, firstName";
        let categoriesSql = "SELECT DISTINCT category FROM quotes ORDER BY category";
        const [authors] = await pool.query(authorsSql);
        const [categories] = await pool.query(categoriesSql);
        res.render('addQuote', {authors, categories});
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).send("Database error!");
    }
});

app.post('/addQuote', isAuthenticated, async(req, res) => {
    let quote = req.body.quote;
    let authorId = req.body.authorId;
    let category = req.body.category;
    let sql = `INSERT INTO quotes (quote, authorId, category) VALUES (?, ?, ?)`;
    const[rows] = await pool.query(sql, [quote, authorId, category])
});

app.listen(3000, ()=>{
    console.log("server started");
});
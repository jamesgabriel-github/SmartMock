var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

// In production wwwroot holds the React build. In development Vite serves React and proxies /api here.
app.UseStaticFiles();

app.MapControllers();

// An unknown API path is a 404, never the React page.
app.MapFallback("/api/{**path}", () => Results.NotFound());

// Any other path without a file extension is a React route.
app.MapFallbackToFile("index.html");

app.Run();

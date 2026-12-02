using Microsoft.AspNetCore.Mvc;

namespace SmartMock.Api.Controllers;

[ApiController]
[Route("api/health")]
public class HealthController : ControllerBase
{
    [HttpGet]
    public HealthResponse Get() => new("ok");
}

public record HealthResponse(string Status);

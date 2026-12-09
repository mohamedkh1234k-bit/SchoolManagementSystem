using Microsoft.AspNetCore.Mvc;
using School.Application.Common;

namespace School.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public abstract class ApiControllerBase : ControllerBase
{
    protected static int StatusFor(string code) => code switch
    {
        "NotFound" => StatusCodes.Status404NotFound,
        "Validation" => StatusCodes.Status400BadRequest,
        "Conflict" => StatusCodes.Status409Conflict,
        "Forbidden" => StatusCodes.Status403Forbidden,
        "Unauthorized" => StatusCodes.Status401Unauthorized,
        _ => StatusCodes.Status400BadRequest
    };

    protected ActionResult<Result<T>> Respond<T>(Result<T> result)
    {
        if (result.IsSuccess) return Ok(result);
        return StatusCode(StatusFor(result.Error!.Code), result);
    }

    protected ActionResult<Result> Respond(Result result)
    {
        if (result.IsSuccess) return Ok(result);
        return StatusCode(StatusFor(result.Error!.Code), result);
    }
}

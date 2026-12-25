using FluentValidation;
using Shenok.Back.Application.Abstractions;
using Shenok.Back.Gateway.Application.Common.Interfaces;

namespace Shenok.Back.Gateway.Application.Profile.UseCases.GetWeeklyListeningGoal;

public sealed record GetWeeklyListeningGoalRequest(Guid UserId);

public sealed class GetWeeklyListeningGoalValidator : AbstractValidator<GetWeeklyListeningGoalRequest>
{
    public GetWeeklyListeningGoalValidator()
    {
        RuleFor(x => x.UserId).NotEmpty();
    }
}

public sealed class GetWeeklyListeningGoalUseCase(IEngagementGateway engagement)
    : IUseCase<GetWeeklyListeningGoalRequest, WeeklyListeningGoal>
{
    public async Task<WeeklyListeningGoal> ExecuteAsync(
        GetWeeklyListeningGoalRequest request,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        return await engagement.GetWeeklyListeningGoalAsync(request.UserId, cancellationToken);
    }
}
